import { requireRecruiter } from "@/lib/server/auth";
import { analyzeJdForFairRubric } from "@/lib/server/evaluation";
import { generateGeminiJson } from "@/lib/server/gemini";
import { handle, jsonOk, readJson } from "@/lib/server/http";
import { saveRubricDraft } from "@/lib/server/repositories";
import { JdSchema } from "@/lib/server/schemas";
import { syncRubricToSupabase } from "@/lib/server/supabase";
import type { BiasWarning, RubricCriterion } from "@/lib/types";

export const runtime = "nodejs";

function normalizeCriteriaWeights(criteria: RubricCriterion[]): RubricCriterion[] {
  const clean = criteria
    .filter((c) => c.name?.trim())
    .slice(0, 6)
    .map((c, idx) => ({
      id: c.id || `gem-rub-${idx + 1}`,
      name: c.name.trim(),
      category: (c.category === "Nice-to-Have" ? "Nice-to-Have" : "Must-Have") as
        | "Must-Have"
        | "Nice-to-Have",
      weight: Math.max(5, Math.min(80, Math.round(Number(c.weight) || 20))),
      description: (c.description || "Evaluated via repository and walkthrough proof.").trim(),
      evidence_target: (c.evidence_target || "Repository commit + live execution demo").trim(),
    }));

  if (clean.length === 0) return [];
  const rawSum = clean.reduce((s, c) => s + c.weight, 0) || 100;
  let running = 0;
  const scaled = clean.map((c, idx) => {
    if (idx === clean.length - 1) {
      return { ...c, weight: Math.max(1, 100 - running) };
    }
    const w = Math.max(5, Math.round((c.weight / rawSum) * 100));
    running += w;
    return { ...c, weight: w };
  });
  return scaled;
}

export async function POST(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    const { jd_text } = await readJson(request, JdSchema);
    const baseline = analyzeJdForFairRubric(jd_text);

    const aiRubric = await generateGeminiJson<{
      criteria?: RubricCriterion[];
      biasWarnings?: Array<{
        flagged_phrase?: string;
        issue_type?: string;
        explanation?: string;
        suggested_replacement?: string;
      }>;
    }>(
      [
        "Convert this job description into 4 concrete, bias-free, skills-first evaluation rubric criteria totaling 100% weight.",
        "Also flag any subtle exclusionary or proxy-biased phrases (e.g., college pedigree, age/tenure proxies, vague culture-fit wording).",
        `Job description:\n${jd_text.slice(0, 4000)}`,
        'Return JSON: { "criteria": [{ "id": "rub-1", "name": string, "category": "Must-Have"|"Nice-to-Have", "weight": number, "description": string, "evidence_target": string }], "biasWarnings": [{ "flagged_phrase": string, "issue_type": "Proxy Variable"|"Vague Requirement"|"Exclusionary Language", "explanation": string, "suggested_replacement": string }] }',
      ].join("\n\n"),
      { temperature: 0.15, timeoutMs: 12000 }
    );

    const normalizedAi = aiRubric?.data?.criteria
      ? normalizeCriteriaWeights(aiRubric.data.criteria)
      : [];

    const existingPhrases = new Set(
      baseline.warnings.map((w) => w.flagged_phrase.trim().toLowerCase())
    );
    const aiWarnings: BiasWarning[] = (aiRubric?.data?.biasWarnings ?? [])
      .filter(
        (w) =>
          w?.flagged_phrase?.trim() &&
          !existingPhrases.has(w.flagged_phrase.trim().toLowerCase())
      )
      .slice(0, 5)
      .map((w, idx) => ({
        id: `gem-bias-${idx + 1}`,
        flagged_phrase: w.flagged_phrase!.trim(),
        issue_type:
          w.issue_type === "Vague Requirement" ||
          w.issue_type === "Exclusionary Language"
            ? w.issue_type
            : "Proxy Variable",
        explanation: (
          w.explanation || "Potentially exclusionary or proxy-biased requirement."
        ).trim(),
        suggested_replacement: (
          w.suggested_replacement ||
          "Replace with an observable skill or work-sample deliverable."
        ).trim(),
        resolved: false,
      }));

    const generated = {
      criteria: normalizedAi.length >= 3 ? normalizedAi : baseline.criteria,
      warnings: [...baseline.warnings, ...aiWarnings],
      engine: normalizedAi.length >= 3 && aiRubric ? aiRubric.model : "deterministic",
      latency_ms: aiRubric?.latencyMs ?? null,
    };

    saveRubricDraft({ jd_text, criteria: generated.criteria, warnings: generated.warnings });
    await syncRubricToSupabase({
      jd_text,
      criteria: generated.criteria,
      warnings: generated.warnings,
    });
    return jsonOk(generated);
  });
}
