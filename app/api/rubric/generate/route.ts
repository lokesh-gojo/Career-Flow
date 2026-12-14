import { analyzeJdForFairRubric } from "@/lib/server/evaluation";
import { jsonError, jsonOk } from "@/lib/server/http";
import { saveRubricDraft } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { jd_text?: string };
    const jdText = (body.jd_text || "").trim();
    if (jdText.length < 20) {
      return jsonError(
        "Enter at least 20 characters in the JD or assignment prompt.",
        400
      );
    }

    const generated = analyzeJdForFairRubric(jdText);
    saveRubricDraft({
      jd_text: jdText,
      criteria: generated.criteria,
      warnings: generated.warnings,
    });

    return jsonOk(generated);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to generate fair rubric",
      500
    );
  }
}
