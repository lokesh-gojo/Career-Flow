import { describe, expect, it } from "vitest";
import { GET as listCandidates } from "@/app/api/candidates/route";
import { GET as getCandidate } from "@/app/api/candidates/[id]/route";
import { PATCH as decide } from "@/app/api/candidates/[id]/decision/route";
import { PATCH as toggleCf } from "@/app/api/candidates/[id]/counterfactuals/[cfId]/route";
import { GET as getRubric, PUT as putRubric } from "@/app/api/rubric/route";
import { POST as generateRubric } from "@/app/api/rubric/generate/route";
import { GET as getFairness } from "@/app/api/fairness/route";
import { PATCH as toggleProxy } from "@/app/api/fairness/proxies/[id]/route";
import { PATCH as setSkill } from "@/app/api/fairness/emerging-skills/[id]/route";
import { PUT as putProgress } from "@/app/api/progress/route";
import { POST as verify } from "@/app/api/submissions/verify/route";
import { DEFAULT_RUBRIC_CRITERIA } from "@/lib/mock-data";
import { TestClient, VALID_PROFILE } from "../helpers";

const JD = "We need a backend engineer who writes tests and ships APIs.";

describe("recruiter routes require sign-in", () => {
  const anon = new TestClient();
  const cases: Array<[string, () => Promise<{ status: number }>]> = [
    ["GET /candidates", () => anon.call(listCandidates)],
    ["GET /candidates/:id", () => anon.call(getCandidate, { params: { id: "APP-2026-104" } })],
    ["PATCH decision", () => anon.call(decide, { method: "PATCH", body: { decision: "rejected", override_note: "aaaaaaaaaa" }, params: { id: "APP-2026-104" } })],
    ["GET /rubric", () => anon.call(getRubric)],
    ["PUT /rubric", () => anon.call(putRubric, { method: "PUT", body: {} })],
    ["POST /rubric/generate", () => anon.call(generateRubric, { method: "POST", body: { jd_text: JD } })],
    ["GET /fairness", () => anon.call(getFairness)],
    ["PATCH proxy", () => anon.call(toggleProxy, { method: "PATCH", params: { id: "px-1" } })],
    ["PATCH emerging skill", () => anon.call(setSkill, { method: "PATCH", body: { status: "approved" }, params: { id: "es-1" } })],
  ];
  for (const [name, run] of cases) {
    it(`${name} → 401`, async () => {
      expect((await run()).status).toBe(401);
    });
  }
});

describe("recruiter decisions", () => {
  const rec = TestClient.recruiter();

  it("records a decision when signed in", async () => {
    const { status, json } = await rec.call(decide, {
      method: "PATCH",
      body: { decision: "shortlisted" },
      params: { id: "APP-2026-104" },
    });
    expect(status).toBe(200);
    expect(json.candidate.recruiter_decision).toBe("shortlisted");
  });

  it("requires a justification to override the band", async () => {
    const { status } = await rec.call(decide, {
      method: "PATCH",
      body: { decision: "rejected", override_note: "   " },
      params: { id: "APP-2026-104" },
    });
    expect(status).toBe(400);
  });

  it("rejects invalid decisions and malformed JSON", async () => {
    expect((await rec.call(decide, { method: "PATCH", body: { decision: "fire" }, params: { id: "APP-2026-104" } })).status).toBe(400);
    expect((await rec.call(decide, { method: "PATCH", rawBody: "{", params: { id: "APP-2026-104" } })).status).toBe(400);
  });

  it("returns 404 for unknown candidates", async () => {
    expect((await rec.call(decide, { method: "PATCH", body: { decision: "pending" }, params: { id: "nope" } })).status).toBe(404);
  });
});

describe("rubric validation", () => {
  const rec = TestClient.recruiter();
  const criteria = DEFAULT_RUBRIC_CRITERIA.map((c) => ({ ...c }));

  it("accepts a valid draft", async () => {
    const { status } = await rec.call(putRubric, { method: "PUT", body: { criteria } });
    expect(status).toBe(200);
  });
  it("rejects weight 999 and -50", async () => {
    for (const weight of [999, -50, 12.5]) {
      const bad = criteria.map((c, i) => (i === 0 ? { ...c, weight } : c));
      expect((await rec.call(putRubric, { method: "PUT", body: { criteria: bad } })).status).toBe(400);
    }
  });
  it("rejects empty criteria names and short JDs", async () => {
    const bad = criteria.map((c, i) => (i === 0 ? { ...c, name: " " } : c));
    expect((await rec.call(putRubric, { method: "PUT", body: { criteria: bad } })).status).toBe(400);
    expect((await rec.call(generateRubric, { method: "POST", body: { jd_text: "short" } })).status).toBe(400);
  });
});

describe("fairness writes", () => {
  const rec = TestClient.recruiter();
  it("toggles a proxy and validates emerging-skill status", async () => {
    const fairness = await rec.call(getFairness);
    const proxyId = fairness.json.proxies[0].id;
    const skillId = fairness.json.emergingSkills[0].id;
    expect((await rec.call(toggleProxy, { method: "PATCH", params: { id: proxyId } })).status).toBe(200);
    expect((await rec.call(toggleProxy, { method: "PATCH", params: { id: "missing" } })).status).toBe(404);
    expect((await rec.call(setSkill, { method: "PATCH", body: { status: "bogus" }, params: { id: skillId } })).status).toBe(400);
    expect((await rec.call(setSkill, { method: "PATCH", body: { status: "approved" }, params: { id: skillId } })).status).toBe(200);
  });
});

describe("counterfactual checklist ownership", () => {
  it("owner and recruiters may toggle; other candidates get 403", async () => {
    const owner = new TestClient();
    await owner.call(putProgress, { method: "PUT", body: { applicant_profile: VALID_PROFILE, step2_completed: true } });
    const sub = await owner.call(verify, {
      method: "POST",
      body: { github_url: "https://github.com/o/r", video_filename: "w.webm" },
    });
    const id = sub.json.candidate.applicant_id;
    const cfId = sub.json.candidate.counterfactuals[0].id;

    expect((await owner.call(toggleCf, { method: "PATCH", params: { id, cfId } })).status).toBe(200);
    expect((await new TestClient().call(toggleCf, { method: "PATCH", params: { id, cfId } })).status).toBe(403);
    expect((await TestClient.recruiter().call(toggleCf, { method: "PATCH", params: { id, cfId } })).status).toBe(200);
    expect((await new TestClient().call(toggleCf, { method: "PATCH", params: { id: "APP-2026-104", cfId: "x" } })).status).toBe(403);
  });
});
