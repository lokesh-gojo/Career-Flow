import { jsonError, jsonOk } from "@/lib/server/http";
import { getRubricDraft, saveRubricDraft } from "@/lib/server/repositories";
import type { BiasWarning, RubricCriterion } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    return jsonOk(getRubricDraft());
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load rubric draft",
      500
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as {
      jd_text?: string;
      criteria?: RubricCriterion[];
      warnings?: BiasWarning[];
    };
    const current = getRubricDraft();
    const next = {
      jd_text: body.jd_text ?? current.jd_text,
      criteria: body.criteria ?? current.criteria,
      warnings: body.warnings ?? current.warnings,
    };
    saveRubricDraft(next);
    return jsonOk(next);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to save rubric draft",
      500
    );
  }
}
