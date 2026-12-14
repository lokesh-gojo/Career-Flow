import { getDb } from "@/lib/server/db";
import { jsonError, jsonOk } from "@/lib/server/http";
import { getCandidateById } from "@/lib/server/repositories";

export const runtime = "nodejs";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string; cfId: string }> }
) {
  try {
    const { id, cfId } = await context.params;
    const candidate = getCandidateById(id);
    if (!candidate) {
      return jsonError("Candidate not found.", 404);
    }

    let found = false;
    const updatedCounterfactuals = candidate.counterfactuals.map((item) => {
      if (item.id === cfId) {
        found = true;
        return { ...item, completed: !item.completed };
      }
      return item;
    });

    if (!found) {
      return jsonError("Counterfactual item not found.", 404);
    }

    const db = getDb();
    db.prepare(
      "UPDATE candidates SET counterfactuals_json = ? WHERE applicant_id = ?"
    ).run(JSON.stringify(updatedCounterfactuals), id);

    return jsonOk({
      ok: true,
      candidate: getCandidateById(id),
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to toggle counterfactual",
      500
    );
  }
}
