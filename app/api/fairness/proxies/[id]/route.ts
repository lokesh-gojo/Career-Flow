import { getDb } from "@/lib/server/db";
import { jsonError, jsonOk } from "@/lib/server/http";

export const runtime = "nodejs";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const row = db
      .prepare("SELECT id, label, description, detected_in, excluded FROM fairness_proxies WHERE id = ?")
      .get(id) as
      | {
          id: string;
          label: string;
          description: string;
          detected_in: string;
          excluded: number;
        }
      | undefined;

    if (!row) {
      return jsonError("Proxy variable not found.", 404);
    }

    const nextExcluded = row.excluded ? 0 : 1;
    db.prepare("UPDATE fairness_proxies SET excluded = ? WHERE id = ?").run(
      nextExcluded,
      id
    );

    return jsonOk({
      ...row,
      excluded: Boolean(nextExcluded),
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to toggle proxy variable",
      500
    );
  }
}
