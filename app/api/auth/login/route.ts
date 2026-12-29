import { z } from "zod";
import {
  checkRecruiterPassword,
  getRecruiterPassword,
  recruiterSetCookie,
  withSessionCookie,
} from "@/lib/server/auth";
import { HttpError, handle, jsonOk, readJson } from "@/lib/server/http";

export const runtime = "nodejs";

const LoginBody = z.object({
  password: z.string().max(200),
  reviewer: z.string().trim().max(120).optional(),
});

export async function POST(request: Request) {
  return handle(async () => {
    const { password, reviewer } = await readJson(request, LoginBody);
    if (!getRecruiterPassword()) {
      throw new HttpError(503, "Recruiter sign-in is not configured. Set RECRUITER_PASSWORD on the server.");
    }
    if (!checkRecruiterPassword(password)) {
      throw new HttpError(401, "Incorrect recruiter password.");
    }
    const actor = reviewer && reviewer.length > 0 ? reviewer : "recruiter";
    return withSessionCookie(jsonOk({ ok: true, actor }), recruiterSetCookie(request, actor));
  });
}
