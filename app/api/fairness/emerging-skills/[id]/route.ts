import { getDb } from "@/lib/server/db";
import { requireRecruiter } from "@/lib/server/auth";
import { EmergingSkillStatusSchema } from "@/lib/server/schemas";
import { HttpError, handle, jsonOk, readJson } from "@/lib/server/http";
import { syncEmergingSkillToSupabase } from "@/lib/server/supabase";
import type { EmergingSkillCluster } from "@/lib/types";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handle(async () => {
    requireRecruiter(request);
    const { id } = await context.params;
    const body = await readJson(request, EmergingSkillStatusSchema);

    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM emerging_skills WHERE id = ?")
      .get(id);
    if (!existing) {
      throw new HttpError(404, "Emerging skill cluster not found.");
    }

    db.prepare("UPDATE emerging_skills SET status = ? WHERE id = ?").run(
      body.status,
      id
    );

    const updated = db
      .prepare(
        "SELECT id, skill_name, cluster_source, candidate_mentions, confidence, status FROM emerging_skills WHERE id = ?"
      )
      .get(id) as unknown as EmergingSkillCluster;

    await syncEmergingSkillToSupabase(updated);

    return jsonOk(updated);
  });
}
