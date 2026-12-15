import { isRecruiter } from "@/lib/server/auth";
import { jsonOk } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return jsonOk({ recruiter: isRecruiter(request) });
}
