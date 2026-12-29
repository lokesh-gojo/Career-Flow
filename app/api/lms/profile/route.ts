import { ensureCandidateSession, withSessionCookie } from "@/lib/server/auth";
import { handle, jsonOk } from "@/lib/server/http";
import { getLmsProfile } from "@/lib/server/lms-repositories";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    return withSessionCookie(jsonOk(getLmsProfile(session.id)), session.setCookie);
  });
}
