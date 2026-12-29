import { ensureCandidateSession, withSessionCookie } from "@/lib/server/auth";
import { handle, jsonOk } from "@/lib/server/http";
import { listLmsCoursesForSession } from "@/lib/server/lms-repositories";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    const { searchParams } = new URL(request.url);
    const track = (searchParams.get("track") || "").trim().toLowerCase();
    let courses = listLmsCoursesForSession(session.id);
    if (track && track !== "all") {
      courses = courses.filter((c) => c.track.toLowerCase() === track);
    }
    return withSessionCookie(jsonOk({ courses }), session.setCookie);
  });
}
