import { getDb } from "@/lib/server/db";
import { requireRecruiter } from "@/lib/server/auth";
import { HttpError, handle, jsonOk } from "@/lib/server/http";
import { syncProxyToSupabase } from "@/lib/server/supabase";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handle(async () => {
    requireRecruiter(request);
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
      throw new HttpError(404, "Proxy variable not found.");
    }

    const nextExcluded = row.excluded ? 0 : 1;
    db.prepare("UPDATE fairness_proxies SET excluded = ? WHERE id = ?").run(
      nextExcluded,
      id
    );

    const updatedProxy = {
      ...row,
      excluded: Boolean(nextExcluded),
    };
    await syncProxyToSupabase(updatedProxy);

    return jsonOk(updatedProxy);
  });
}
