import { z } from "zod";
import { ensureCandidateSession, withSessionCookie } from "@/lib/server/auth";
import { HttpError, handle, jsonOk, readJson } from "@/lib/server/http";
import { toggleCourseModule } from "@/lib/server/lms-repositories";

export const runtime = "nodejs";

const ToggleModuleSchema = z.object({
  module_id: z.string().min(1).max(64),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handle(async () => {
    const session = ensureCandidateSession(request);
    const { id } = await context.params;
    const body = await readJson(request, ToggleModuleSchema);
    const result = toggleCourseModule(session.id, id, body.module_id);
    if (!result) {
      throw new HttpError(404, "Course not found.");
    }
    if ("error" in result) {
      throw new HttpError(400, "Unknown module ID for this course.");
    }
    return withSessionCookie(jsonOk({ ok: true, ...result }), session.setCookie);
  });
}
