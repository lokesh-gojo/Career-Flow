import { describe, expect, it } from "vitest";
import { GET as getProgress, PUT } from "@/app/api/progress/route";
import { POST as verify } from "@/app/api/submissions/verify/route";
import { GET as detail } from "@/app/api/candidates/[id]/route";
import { PATCH as decide } from "@/app/api/candidates/[id]/decision/route";
import { PATCH as toggleCf } from "@/app/api/candidates/[id]/counterfactuals/[cfId]/route";
import { getCandidateById } from "@/lib/server/repositories";
import { GOOD_TEXT, TestClient, VALID_PROFILE } from "../helpers";

const answers = Object.fromEntries(
  ["q-1", "q-2", "q-3"].map((id) => [id, { mode: "text", transcript_or_note: GOOD_TEXT, duration_sec: 60, recorded: true }])
);

async function submitted(c = new TestClient()) {
  await c.call(PUT, { method: "PUT", body: { applicant_profile: VALID_PROFILE, step2_completed: true } });
  const sub = await c.call(verify, {
    method: "POST",
    body: { github_url: "https://github.com/test-applicant/ledger", video_filename: "w.webm" },
  });
  return { c, id: sub.json.candidate.applicant_id as string, cfId: sub.json.candidate.counterfactuals[0].id as string };
}

describe("recruiter decisions are not undone by later candidate edits", () => {
  it("keeps stage, band and identity once a decision is made", async () => {
    const { c, id } = await submitted();
    const rec = TestClient.recruiter();
    await rec.call(decide, { method: "PATCH", body: { decision: "rejected" }, params: { id } });
    const before = getCandidateById(id)!;

    await c.call(PUT, { method: "PUT", body: { interview_answers: answers, applicant_profile: { full_name: "Renamed" } } });
    const after = getCandidateById(id)!;
    expect(after.recruiter_decision).toBe("rejected");
    expect(after.stage_status).toBe(before.stage_status);
    expect(after.band).toBe(before.band);
    expect(after.full_name).toBe(before.full_name);
  });

  it("refuses a Step 3 resubmission after a decision", async () => {
    const { c, id } = await submitted();
    await TestClient.recruiter().call(decide, { method: "PATCH", body: { decision: "more_evidence" }, params: { id } });
    const res = await c.call(verify, {
      method: "POST",
      body: { github_url: "https://github.com/test-applicant/other", video_filename: "w.webm" },
    });
    expect(res.status).toBe(409);
    expect(getCandidateById(id)!.github_url).toContain("/ledger");
  });

  it("keeps checklist ticks when the record is rebuilt", async () => {
    const { c, id, cfId } = await submitted();
    await c.call(toggleCf, { method: "PATCH", params: { id, cfId } });
    await c.call(PUT, { method: "PUT", body: { applicant_profile: { motivation: "Updated motivation text." } } });
    const item = getCandidateById(id)!.counterfactuals.find((x) => x.id === cfId);
    expect(item?.completed).toBe(true);
  });
});

describe("blind mode never leaks identity", () => {
  it("decision and checklist responses are redacted with ?blind=true", async () => {
    const { id, cfId } = await submitted();
    const rec = TestClient.recruiter();
    const d = await rec.call(decide, {
      method: "PATCH",
      url: `http://x/api/candidates/${id}/decision?blind=true`,
      body: { decision: "pending" },
      params: { id },
    });
    expect(JSON.stringify(d.json)).not.toContain(VALID_PROFILE.full_name);
    expect(JSON.stringify(d.json)).not.toContain(VALID_PROFILE.email);
    const t = await rec.call(toggleCf, {
      method: "PATCH",
      url: `http://x/api/candidates/${id}/counterfactuals/${cfId}?blind=true`,
      params: { id, cfId },
    });
    expect(JSON.stringify(t.json)).not.toContain(VALID_PROFILE.full_name);
  });

  it("masks the GitHub owner everywhere in blind detail", async () => {
    const { id } = await submitted();
    const { json } = await TestClient.recruiter().call(detail, {
      url: `http://x/api/candidates/${id}?blind=true`,
      params: { id },
    });
    expect(JSON.stringify(json)).not.toContain("test-applicant");
    expect(json.github_url).toBe("https://github.com/[hidden]/ledger");
  });
});

describe("robustness", () => {
  it("a malformed cookie gets a fresh session instead of a 500", async () => {
    const c = new TestClient();
    const res = await getProgress(new Request("http://x/api/progress", { headers: { cookie: "cf_candidate=%E0%A4%A; cf_recruiter=%zz" } }));
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toContain("cf_candidate=");
    void c;
  });

  it("Step 3 requires Step 2", async () => {
    const c = new TestClient();
    await c.call(PUT, { method: "PUT", body: { applicant_profile: VALID_PROFILE } });
    const res = await c.call(verify, { method: "POST", body: { github_url: "https://github.com/a/b", video_filename: "w.webm" } });
    expect(res.status).toBe(400);
  });

  it("a non-override decision clears a stale override note", async () => {
    const { id } = await submitted();
    const rec = TestClient.recruiter();
    // band is human_review, so shortlisting is an override and needs a note
    await rec.call(decide, { method: "PATCH", body: { decision: "shortlisted", override_note: "Strong repo despite abstention." }, params: { id } });
    const r = await rec.call(decide, { method: "PATCH", body: { decision: "pending" }, params: { id } });
    expect(r.json.candidate.override_note).toBeUndefined();
  });

  it("cookies are Secure only over https", async () => {
    const http = await getProgress(new Request("http://x/api/progress"));
    expect(http.headers.get("set-cookie")).not.toMatch(/Secure/);
    const https = await getProgress(new Request("https://x/api/progress"));
    expect(https.headers.get("set-cookie")).toMatch(/Secure/);
    const proxied = await getProgress(new Request("http://x/api/progress", { headers: { "x-forwarded-proto": "https" } }));
    expect(proxied.headers.get("set-cookie")).toMatch(/Secure/);
  });
});
