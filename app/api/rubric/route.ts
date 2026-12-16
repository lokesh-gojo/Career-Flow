import { requireRecruiter } from "@/lib/server/auth";
import { handle, jsonOk, readJson } from "@/lib/server/http";
import { getRubricDraft, saveRubricDraft } from "@/lib/server/repositories";
import { syncRubricToSupabase } from "@/lib/server/supabase";
import { RubricDraftSchema } from "@/lib/server/schemas";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    return jsonOk(getRubricDraft());
  });
}

/** Drafts may be unnormalised mid-edit, but every weight must be an integer 0–100. */
export async function PUT(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    const body = await readJson(request, RubricDraftSchema);
    const current = getRubricDraft();
    const next = {
      jd_text: body.jd_text ?? current.jd_text,
      criteria: body.criteria ?? current.criteria,
      warnings: body.warnings ?? current.warnings,
    };
    saveRubricDraft(next);
    await syncRubricToSupabase(next);
    return jsonOk(next);
  });
}
