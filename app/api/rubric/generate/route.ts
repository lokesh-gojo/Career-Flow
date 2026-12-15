import { requireRecruiter } from "@/lib/server/auth";
import { analyzeJdForFairRubric } from "@/lib/server/evaluation";
import { handle, jsonOk, readJson } from "@/lib/server/http";
import { saveRubricDraft } from "@/lib/server/repositories";
import { JdSchema } from "@/lib/server/schemas";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handle(async () => {
    requireRecruiter(request);
    const { jd_text } = await readJson(request, JdSchema);
    const generated = analyzeJdForFairRubric(jd_text);
    saveRubricDraft({ jd_text, criteria: generated.criteria, warnings: generated.warnings });
    return jsonOk(generated);
  });
}
