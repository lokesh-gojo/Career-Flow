import { ensureCandidateSession, withSessionCookie } from "@/lib/server/auth";
import { HttpError, handle, jsonOk } from "@/lib/server/http";
import { enrollInCourse } from "@/lib/server/lms-repositories";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    const { id } = await context.params;
    const result = enrollInCourse(session.id, id);
    if (!result) {
      throw new HttpError(404, "Course not found.");
    }
    return withSessionCookie(jsonOk({ ok: true, ...result }), session.setCookie);
  });
}
