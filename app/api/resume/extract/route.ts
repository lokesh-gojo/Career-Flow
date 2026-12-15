import { extractPdfText, extractSkillsFromText } from "@/lib/server/evaluation";
import { HttpError, handle, jsonOk } from "@/lib/server/http";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;

/** Preview skills from the text of an uploaded PDF resume. Nothing is stored. */
export async function POST(request: Request) {
  return handle(async () => {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      throw new HttpError(400, "Upload the resume as a PDF file (multipart/form-data).");
    }
    let file: FormDataEntryValue | null;
    try {
      file = (await request.formData()).get("file");
    } catch {
      throw new HttpError(400, "Could not read the uploaded form.");
    }
    if (!(file instanceof File)) {
      throw new HttpError(400, "Missing PDF file upload.");
    }
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      throw new HttpError(400, "Only PDF resume files are supported.");
    }
    if (file.size > MAX_BYTES) {
      throw new HttpError(413, "Resume must be 5 MB or smaller.");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const header = new TextDecoder("latin1").decode(bytes.slice(0, 5));
    if (header !== "%PDF-") {
      throw new HttpError(400, "That file is not a valid PDF.");
    }

    let text: string;
    try {
      text = await extractPdfText(bytes);
    } catch {
      throw new HttpError(400, "That PDF could not be read. Try exporting it again.");
    }

    const extracted_skills = extractSkillsFromText(text);
    const note = !text.trim()
      ? "No readable text found — the PDF may be a scanned image. Skills were not extracted."
      : extracted_skills.length === 0
        ? "No recognised technical skills were found in the resume text."
        : undefined;

    return jsonOk({ filename: file.name, extracted_skills, ...(note ? { note } : {}) });
  });
}
