export const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
] as const;

export type GeminiModelName = (typeof GEMINI_MODELS)[number];

export interface GeminiDiagnostics {
  configured: boolean;
  modelChain: readonly GeminiModelName[];
  lastUsedModel: GeminiModelName | null;
  lastSuccessAt: string | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  totalCalls: number;
  successCount: number;
  failoverCount: number;
  fallbackCount: number;
}

const telemetry: Omit<GeminiDiagnostics, "configured" | "modelChain"> = {
  lastUsedModel: null,
  lastSuccessAt: null,
  lastLatencyMs: null,
  lastError: null,
  totalCalls: 0,
  successCount: 0,
  failoverCount: 0,
  fallbackCount: 0,
};

export function getGeminiApiKey(): string | null {
  if (process.env.VITEST) return null;
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
  return key.length > 0 ? key : null;
}

export function getGeminiDiagnostics(): GeminiDiagnostics {
  return {
    configured: Boolean(getGeminiApiKey()),
    modelChain: GEMINI_MODELS,
    ...telemetry,
  };
}

function stripJsonFence(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

export async function generateGeminiJson<T>(
  prompt: string,
  options?: { temperature?: number; timeoutMs?: number }
): Promise<{ data: T; model: GeminiModelName; latencyMs: number } | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const temperature = options?.temperature ?? 0.1;
  const timeoutMs = options?.timeoutMs ?? 15000;
  telemetry.totalCalls += 1;

  for (let i = 0; i < GEMINI_MODELS.length; i++) {
    const model = GEMINI_MODELS[i];
    if (i > 0) telemetry.failoverCount += 1;

    const started = Date.now();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(timeoutMs),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature,
            },
          }),
        }
      );

      if (res.status === 401 || res.status === 403) {
        telemetry.lastError = `HTTP ${res.status} (invalid or unauthorized API key)`;
        telemetry.fallbackCount += 1;
        return null;
      }
      if (!res.ok) {
        telemetry.lastError = `${model}: HTTP ${res.status}`;
        continue;
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        telemetry.lastError = `${model}: empty candidate output`;
        continue;
      }

      const parsed = JSON.parse(stripJsonFence(rawText)) as T;
      const latencyMs = Date.now() - started;
      telemetry.lastUsedModel = model;
      telemetry.lastSuccessAt = new Date().toISOString();
      telemetry.lastLatencyMs = latencyMs;
      telemetry.lastError = null;
      telemetry.successCount += 1;
      return { data: parsed, model, latencyMs };
    } catch (err) {
      telemetry.lastError = `${model}: ${err instanceof Error ? err.message : "request failed"}`;
      continue;
    }
  }

  telemetry.fallbackCount += 1;
  return null;
}

export async function probeGeminiHealth(): Promise<{
  ok: boolean;
  model: GeminiModelName | null;
  latencyMs: number | null;
  diagnostics: GeminiDiagnostics;
}> {
  const res = await generateGeminiJson<{ status?: string }>(
    'Return strictly JSON: {"status":"ok"}',
    { temperature: 0, timeoutMs: 10000 }
  );
  return {
    ok: Boolean(res && res.data?.status === "ok"),
    model: res?.model ?? null,
    latencyMs: res?.latencyMs ?? null,
    diagnostics: getGeminiDiagnostics(),
  };
}
