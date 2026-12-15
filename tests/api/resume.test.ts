import { describe, expect, it } from "vitest";
import { POST as extract } from "@/app/api/resume/extract/route";
import { TestClient } from "../helpers";
import { makePdf } from "../pdf-fixture";

function form(bytes: Uint8Array, name = "resume.pdf") {
  const fd = new FormData();
  fd.append("file", new File([bytes as BlobPart], name, { type: "application/pdf" }));
  return fd;
}

describe("POST /api/resume/extract", () => {
  const c = new TestClient();

  it("rejects a 5-byte junk file", async () => {
    const { status } = await c.call(extract, { method: "POST", rawBody: form(new Uint8Array([1, 2, 3, 4, 5])) });
    expect(status).toBe(400);
  });

  it("rejects files over 5 MB", async () => {
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(new TextEncoder().encode("%PDF-1.4"));
    const { status } = await c.call(extract, { method: "POST", rawBody: form(big) });
    expect(status).toBe(413);
  });

  it("rejects non-PDF names and JSON filename-only requests", async () => {
    expect((await c.call(extract, { method: "POST", rawBody: form(makePdf("x"), "cv.docx") })).status).toBe(400);
    expect((await c.call(extract, { method: "POST", body: { filename: "pytorch-docker.pdf" } })).status).toBe(400);
  });

  it("extracts skills from real PDF text", async () => {
    const { status, json } = await c.call(extract, {
      method: "POST",
      rawBody: form(makePdf("Built REST APIs with FastAPI and Docker")),
    });
    expect(status).toBe(200);
    expect(json.extracted_skills).toEqual(expect.arrayContaining(["FastAPI", "Docker"]));
    expect(json.extracted_skills).not.toContain("TypeScript");
  });

  it("returns empty skills for PDF without text", async () => {
    const { status, json } = await c.call(extract, { method: "POST", rawBody: form(makePdf()) });
    expect(status).toBe(200);
    expect(json.extracted_skills).toEqual([]);
    expect(json.note).toMatch(/no readable text/i);
  });

  it("returns 400 (not 500) for a corrupt PDF", async () => {
    const corrupt = new TextEncoder().encode("%PDF-1.4\nthis is not really a pdf");
    const { status } = await c.call(extract, { method: "POST", rawBody: form(corrupt) });
    expect(status).toBe(400);
  });
});
