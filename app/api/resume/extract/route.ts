import { extractSkillsFromFilenameAndText } from "@/lib/server/evaluation";
import { jsonError, jsonOk } from "@/lib/server/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let filename = "";
    let textPreview = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return jsonError("Missing PDF file upload.", 400);
      }
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        return jsonError("Only PDF resume files are supported.", 400);
      }
      filename = file.name;
      const bytes = new Uint8Array(await file.arrayBuffer());
      // Extract ASCII snippets from PDF bytes as lightweight metadata fallback
      textPreview = new TextDecoder("latin1").decode(bytes.slice(0, 65536));
    } else {
      const body = (await request.json()) as { filename?: string };
      filename = (body.filename || "").trim();
      if (!filename) {
        return jsonError("Resume filename is required.", 400);
      }
    }

    const extracted_skills = extractSkillsFromFilenameAndText(
      filename,
      textPreview
    );
    return jsonOk({ filename, extracted_skills });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to extract resume skills",
      500
    );
  }
}
