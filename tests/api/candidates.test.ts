import { describe, expect, it } from "vitest";
import { GET as list } from "@/app/api/candidates/route";
import { GET as detail } from "@/app/api/candidates/[id]/route";
import { GET as mine } from "@/app/api/me/candidate/route";
import { PUT as putProgress } from "@/app/api/progress/route";
import { POST as verify } from "@/app/api/submissions/verify/route";
import { INITIAL_CANDIDATES } from "@/lib/mock-data";
import { TestClient, VALID_PROFILE } from "../helpers";

const rec = TestClient.recruiter();

describe("Proxy-Blind review is enforced on the server", () => {
  it("blind list contains no real names, emails, colleges or gap notes", async () => {
    const { status, json } = await rec.call(list, { url: "http://x/api/candidates?blind=true" });
    expect(status).toBe(200);
    const payload = JSON.stringify(json);
    for (const c of INITIAL_CANDIDATES) {
      expect(payload).not.toContain(c.full_name);
      expect(payload).not.toContain(c.email);
      expect(payload).not.toContain(c.college);
    }
    expect(json.every((c: { resume_gap_note: unknown }) => c.resume_gap_note === null)).toBe(true);
  });

  it("blind search ignores names", async () => {
    const { json } = await rec.call(list, { url: "http://x/api/candidates?blind=true&q=Aarav" });
    expect(json).toEqual([]);
    const named = await rec.call(list, { url: "http://x/api/candidates?q=Aarav" });
    expect(named.json).toHaveLength(1);
  });

  it("blind detail is redacted", async () => {
    const { json } = await rec.call(detail, {
      url: "http://x/api/candidates/APP-2026-104?blind=true",
      params: { id: "APP-2026-104" },
    });
    expect(json.full_name).toBe(json.blind_label);
    expect(json.email).toBe("");
  });

  it("non-blind mode still returns identities to recruiters", async () => {
    const { json } = await rec.call(detail, { params: { id: "APP-2026-104" } });
    expect(json.full_name).toBe("Aarav Deshmukh");
  });
});

describe("GET /api/me/candidate", () => {
  it("404 for a new session, own record after submitting", async () => {
    const c = new TestClient();
    expect((await c.call(mine)).status).toBe(404);
    await c.call(putProgress, { method: "PUT", body: { applicant_profile: VALID_PROFILE, step2_completed: true } });
    const sub = await c.call(verify, {
      method: "POST",
      body: { github_url: "https://github.com/me/repo", video_filename: "w.mp4" },
    });
    const { status, json } = await c.call(mine);
    expect(status).toBe(200);
    expect(json.applicant_id).toBe(sub.json.candidate.applicant_id);
    expect(json.full_name).toBe(VALID_PROFILE.full_name);
  });
});
