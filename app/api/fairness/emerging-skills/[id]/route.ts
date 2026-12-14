import { getDb } from "@/lib/server/db";
import { jsonError, jsonOk } from "@/lib/server/http";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      status?: "approved" | "dismissed" | "pending";
    };

    if (
      body.status !== "approved" &&
      body.status !== "dismissed" &&
      body.status !== "pending"
    ) {
      return jsonError("Invalid emerging skill status.", 400);
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM emerging_skills WHERE id = ?")
      .get(id);
    if (!existing) {
      return jsonError("Emerging skill cluster not found.", 404);
    }

    db.prepare("UPDATE emerging_skills SET status = ? WHERE id = ?").run(
      body.status,
      id
    );

    const updated = db
      .prepare(
        "SELECT id, skill_name, cluster_source, candidate_mentions, confidence, status FROM emerging_skills WHERE id = ?"
      )
      .get(id);

    return jsonOk(updated);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to update emerging skill",
      500
    );
  }
}
