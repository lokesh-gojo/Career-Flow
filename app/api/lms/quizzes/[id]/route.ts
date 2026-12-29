import { HttpError, handle, jsonOk } from "@/lib/server/http";
import { getSanitizedQuiz } from "@/lib/server/lms-repositories";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handle(async () => {
    const { id } = await context.params;
    const quiz = getSanitizedQuiz(id);
    if (!quiz) {
      throw new HttpError(404, "Quiz not found.");
    }
    return jsonOk({ quiz });
  });
}
