import { requireRecruiter } from "@/lib/server/auth";
import { getGeminiDiagnostics, probeGeminiHealth } from "@/lib/server/gemini";
import { handle, jsonOk } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET() {
  return jsonOk(getGeminiDiagnostics());
}

export async function POST(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    const result = await probeGeminiHealth();
    return jsonOk(result);
  });
}
