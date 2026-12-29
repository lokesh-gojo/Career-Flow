import { getRecruiterActor } from "@/lib/server/auth";
import { jsonOk } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const actor = getRecruiterActor(request);
  return jsonOk({ recruiter: Boolean(actor), actor });
}
