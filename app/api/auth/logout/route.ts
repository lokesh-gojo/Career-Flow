import { recruiterClearCookie, withSessionCookie } from "@/lib/server/auth";
import { jsonOk } from "@/lib/server/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withSessionCookie(jsonOk({ ok: true }), recruiterClearCookie(request));
}
