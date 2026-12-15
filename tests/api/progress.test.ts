import { describe, expect, it } from "vitest";
import { DELETE, GET, PUT } from "@/app/api/progress/route";
import { POST as verify } from "@/app/api/submissions/verify/route";
import { getCandidateById } from "@/lib/server/repositories";
import { GOOD_TEXT, TestClient, VALID_PROFILE } from "../helpers";

async function applyAndSubmit(c: TestClient, name = VALID_PROFILE.full_name) {
  await c.call(PUT, { method: "PUT", body: { applicant_profile: { ...VALID_PROFILE, full_name: name }, step2_completed: true } });
  return c.call(verify, {
    method: "POST",
    body: { github_url: "https://github.com/test/repo", video_filename: "walkthrough.webm" },
  });
}

const answers = (text: string, mode: "text" | "video" = "text", duration = 60) =>
  Object.fromEntries(
    ["q-1", "q-2", "q-3"].map((id) => [id, { mode, transcript_or_note: text, duration_sec: duration, recorded: true }])
  );

describe("/api/progress sessions", () => {
  it("issues a session cookie and starts empty", async () => {
    const c = new TestClient();
    const { status, json } = await c.call(GET);
    expect(status).toBe(200);
    expect(c.cookies.has("cf_candidate")).toBe(true);
    expect(json.step1_completed).toBe(false);
    expect(json.applicant_id).toBeUndefined();
  });

  it("isolates two sessions", async () => {
    const a = new TestClient();
    const b = new TestClient();
    await a.call(PUT, { method: "PUT", body: { applicant_profile: VALID_PROFILE, step2_completed: true } });
    const bView = await b.call(GET);
    expect(bView.json.applicant_profile.full_name).toBe("");
    expect(bView.json.applicant_profile.email).toBe("");
    const aView = await a.call(GET);
    expect(aView.json.applicant_profile.full_name).toBe("Test Applicant");
    expect(aView.json.step1_completed).toBe(true);
  });

  it("does not complete step 1 without consent or a valid email", async () => {
    const c = new TestClient();
    const r1 = await c.call(PUT, { method: "PUT", body: { applicant_profile: { ...VALID_PROFILE, ai_consent_accepted: false } } });
    expect(r1.json.progress.step1_completed).toBe(false);
    const r2 = await c.call(PUT, { method: "PUT", body: { applicant_profile: { ...VALID_PROFILE, email: "nope" } } });
    expect(r2.json.progress.step1_completed).toBe(false);
  });

  it("ignores client step flags and submission", async () => {
    const before = getCandidateById("APP-2026-317");
    const c = new TestClient();
    const { status, json } = await c.call(PUT, {
      method: "PUT",
      body: {
        applicant_id: "APP-2026-317",
        step1_completed: true,
        step3_completed: true,
        step4_completed: true,
        submission: { github_url: "x", pipeline_completed: true },
        applicant_profile: { full_name: "Hijacker" },
      },
    });
    expect(status).toBe(200);
    expect(json.progress.applicant_id).toBeUndefined();
    expect(json.progress.step1_completed).toBe(false);
    expect(json.progress.step3_completed).toBe(false);
    expect(json.progress.step4_completed).toBe(false);
    expect(json.progress.submission.github_url).toBe("");
    expect(json.candidate).toBeNull();
    expect(getCandidateById("APP-2026-317")).toEqual(before);
  });

  it("returns 400 for malformed JSON", async () => {
    const c = new TestClient();
    const { status } = await c.call(PUT, { method: "PUT", rawBody: "{oops" });
    expect(status).toBe(400);
  });

  it("DELETE only removes own candidate", async () => {
    const a = new TestClient();
    const b = new TestClient();
    const subA = await applyAndSubmit(a, "Alpha");
    const subB = await applyAndSubmit(b, "Bravo");
    const idA = subA.json.candidate.applicant_id;
    const idB = subB.json.candidate.applicant_id;
    expect(idA).not.toBe(idB);

    await b.call(DELETE, { method: "DELETE" });
    expect(getCandidateById(idB)).toBeNull();
    expect(getCandidateById(idA)?.full_name).toBe("Alpha");
    expect(getCandidateById("APP-2026-104")).not.toBeNull();
  });
});

describe("/api/submissions/verify", () => {
  it("requires step 1 first", async () => {
    const c = new TestClient();
    const { status } = await c.call(verify, {
      method: "POST",
      body: { github_url: "https://github.com/a/b", video_filename: "w.webm" },
    });
    expect(status).toBe(400);
  });

  it("rejects look-alike GitHub hosts and missing video", async () => {
    const c = new TestClient();
    await c.call(PUT, { method: "PUT", body: { applicant_profile: VALID_PROFILE, step2_completed: true } });
    const evil = await c.call(verify, {
      method: "POST",
      body: { github_url: "https://evil-github.com.attacker.io/a/b", video_filename: "w.webm" },
    });
    expect(evil.status).toBe(400);
    const noVideo = await c.call(verify, { method: "POST", body: { github_url: "https://github.com/a/b" } });
    expect(noVideo.status).toBe(400);
  });

  it("reports checks as simulated, not passed, and abstains until step 4", async () => {
    const c = new TestClient();
    const { status, json } = await applyAndSubmit(c);
    expect(status).toBe(200);
    expect(json.checks.every((ch: { status: string }) => ch.status === "simulated")).toBe(true);
    expect(json.candidate.band).toBe("human_review");
    expect(json.candidate.evidence_score).toBeNull();
    expect(json.candidate.applicant_id).toMatch(/^APP-2026-[A-Z2-9]{6}$/);
  });
});

describe("step 4 scoring", () => {
  it("blank answers abstain", async () => {
    const c = new TestClient();
    await applyAndSubmit(c);
    const { json } = await c.call(PUT, {
      method: "PUT",
      body: { interview_answers: answers(""), step4_completed: true },
    });
    expect(json.progress.step4_completed).toBe(false);
    expect(json.candidate.band).toBe("human_review");
    expect(json.candidate.evidence_score).toBeNull();
    expect(json.candidate.abstention_flag).toBe(true);
  });

  it("too-short recordings abstain", async () => {
    const c = new TestClient();
    await applyAndSubmit(c);
    const { json } = await c.call(PUT, { method: "PUT", body: { interview_answers: answers("", "video", 3) } });
    expect(json.progress.step4_completed).toBe(false);
  });

  it("valid answers complete step 4", async () => {
    const c = new TestClient();
    await applyAndSubmit(c);
    const { json } = await c.call(PUT, { method: "PUT", body: { interview_answers: answers(GOOD_TEXT) } });
    expect(json.progress.step4_completed).toBe(true);
    expect(json.candidate.abstention_flag).toBe(false);
    expect(json.candidate.evidence_score).not.toBeNull();
  });

  it("answers before step 3 do not complete step 4", async () => {
    const c = new TestClient();
    await c.call(PUT, { method: "PUT", body: { applicant_profile: VALID_PROFILE, step2_completed: true } });
    const { json } = await c.call(PUT, { method: "PUT", body: { interview_answers: answers(GOOD_TEXT) } });
    expect(json.progress.step4_completed).toBe(false);
    expect(json.candidate).toBeNull();
  });
});
