import { handle, jsonOk } from "@/lib/server/http";
import { listLmsQuizzes } from "@/lib/server/lms-repositories";

export const runtime = "nodejs";

export async function GET() {
  return handle(async () => {
    return jsonOk({ quizzes: listLmsQuizzes() });
  });
}
