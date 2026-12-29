import { z } from "zod";
import { ensureCandidateSession, withSessionCookie } from "@/lib/server/auth";
import { HttpError, handle, jsonOk, readJson } from "@/lib/server/http";
import { gradeLmsQuiz } from "@/lib/server/lms-repositories";

export const runtime = "nodejs";

const SubmitQuizSchema = z.object({
  answers: z.record(z.string().max(64), z.number().int().min(0).max(10)),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    const { id } = await context.params;
    const body = await readJson(request, SubmitQuizSchema);
    const result = gradeLmsQuiz(session.id, id, body.answers);
    if (!result) {
      throw new HttpError(404, "Quiz not found.");
    }
    return withSessionCookie(jsonOk({ ok: true, ...result }), session.setCookie);
  });
}
