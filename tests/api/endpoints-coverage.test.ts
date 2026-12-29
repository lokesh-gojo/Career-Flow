import { describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getTask } from "@/app/api/task/route";
import { GET as getMatches } from "@/app/api/matches/route";
import { GET as getEsco } from "@/app/api/skills/esco/route";
import { GET as getFairness } from "@/app/api/fairness/route";
import { GET as getAudit } from "@/app/api/audit/route";
import { GET as getQuestions } from "@/app/api/interview/questions/route";
import { GET as getProgress, PUT as putProgress, DELETE as deleteProgress } from "@/app/api/progress/route";
import { POST as verifySubmission } from "@/app/api/submissions/verify/route";
import { PATCH as decideCandidate } from "@/app/api/candidates/[id]/decision/route";
import { PATCH as toggleProxy } from "@/app/api/fairness/proxies/[id]/route";
import { PATCH as patchEmergingSkill } from "@/app/api/fairness/emerging-skills/[id]/route";
import { GET as getRubric, PUT as putRubric } from "@/app/api/rubric/route";
import { POST as generateRubric } from "@/app/api/rubric/generate/route";
import { TestClient, VALID_PROFILE } from "../helpers";

describe("Core platform & discovery endpoints", () => {
  it("returns SQLite health and seeded table counts", async () => {
    const anon = new TestClient();
    const res = await anon.call(getHealth, { url: "http://localhost/api/health" });
    expect(res.status).toBe(200);
    expect(res.json.status).toBe("ok");
    expect(res.json.database).toBe("sqlite");
    expect(res.json.counts.candidates).toBeGreaterThanOrEqual(4);
    expect(res.json.counts.job_matches).toBeGreaterThanOrEqual(4);
    expect(res.json.supabase.configured).toBe(false);
  });

  it("returns default, all, and track-filtered starter task briefs", async () => {
    const anon = new TestClient();
    const defRes = await anon.call(getTask, { url: "http://localhost/api/task" });
    expect(defRes.status).toBe(200);
    expect(defRes.json.rubric.reduce((s: number, c: { weight: number }) => s + c.weight, 0)).toBe(100);

    const allRes = await anon.call(getTask, { url: "http://localhost/api/task?all=true" });
    expect(allRes.status).toBe(200);
    expect(allRes.json.length).toBeGreaterThanOrEqual(4);

    const pyRes = await anon.call(getTask, {
      url: "http://localhost/api/task?track=Python%20%2F%20AI%20Intern",
    });
    expect(pyRes.status).toBe(200);
    expect(pyRes.json.slug).toBe("python-ai-intern-grounded-rag-evaluator");
  });

  it("filters job matches and validates ESCO query input", async () => {
    const anon = new TestClient();
    const allMatches = await anon.call(getMatches, { url: "http://localhost/api/matches" });
    expect(allMatches.status).toBe(200);
    expect(allMatches.json.length).toBeGreaterThanOrEqual(4);

    const directMatches = await anon.call(getMatches, {
      url: "http://localhost/api/matches?match_type=Direct%20Fit",
    });
    expect(directMatches.status).toBe(200);
    expect(
      directMatches.json.every((m: { match_type: string }) => m.match_type === "Direct Fit")
    ).toBe(true);

    const missingEsco = await anon.call(getEsco, { url: "http://localhost/api/skills/esco" });
    expect(missingEsco.status).toBe(400);
  });
});

describe("Recruiter fairness & rubric endpoints", () => {
  it("enforces recruiter auth on fairness endpoints and detects simulated drift", async () => {
    const anon = new TestClient();
    expect((await anon.call(getFairness, { url: "http://localhost/api/fairness" })).status).toBe(401);

    const rec = TestClient.recruiter();
    const compliant = await rec.call(getFairness, { url: "http://localhost/api/fairness" });
    expect(compliant.status).toBe(200);
    expect(compliant.json.cohorts.every((c: { impact_ratio: number }) => c.impact_ratio >= 0.8)).toBe(true);

    const drifting = await rec.call(getFairness, {
      url: "http://localhost/api/fairness?simulateDrift=true",
    });
    expect(drifting.status).toBe(200);
    expect(drifting.json.cohorts.some((c: { impact_ratio: number }) => c.impact_ratio < 0.8)).toBe(true);

    const toggled = await rec.call(toggleProxy, {
      method: "PATCH",
      params: { id: "px-1" },
    });
    expect(toggled.status).toBe(200);
    expect(toggled.json.excluded).toBe(false);

    expect(
      (await rec.call(toggleProxy, { method: "PATCH", params: { id: "missing-id" } })).status
    ).toBe(404);

    const approved = await rec.call(patchEmergingSkill, {
      method: "PATCH",
      params: { id: "es-1" },
      body: { status: "approved" },
    });
    expect(approved.status).toBe(200);
    expect(approved.json.status).toBe("approved");

    expect(
      (
        await rec.call(patchEmergingSkill, {
          method: "PATCH",
          params: { id: "es-1" },
          body: { status: "invalid-status" },
        })
      ).status
    ).toBe(400);
  });

  it("generates domain-aware rubrics with bias warnings and persists drafts", async () => {
    const rec = TestClient.recruiter();
    const generated = await rec.call(generateRubric, {
      method: "POST",
      body: {
        jd_text:
          "Hiring a Data Analyst intern from Tier-1 IIT college to build funnel and cohort conversion dashboards using SQL and Python pandas.",
      },
    });
    expect(generated.status).toBe(200);
    expect(generated.json.warnings.length).toBeGreaterThanOrEqual(1);
    expect(
      generated.json.criteria.reduce((s: number, c: { weight: number }) => s + c.weight, 0)
    ).toBe(100);

    const saved = await rec.call(putRubric, {
      method: "PUT",
      body: { jd_text: "Updated analytical JD requiring SQL query optimization and unit tests." },
    });
    expect(saved.status).toBe(200);

    const fetched = await rec.call(getRubric);
    expect(fetched.status).toBe(200);
    expect(fetched.json.jd_text).toContain("SQL query optimization");
  });
});

describe("Audit trail, DPDP export, track probes, and video duration", () => {
  it("enforces recruiter auth on /api/audit and logs decisions, submissions, and erasures", async () => {
    const anon = new TestClient();
    expect((await anon.call(getAudit)).status).toBe(401);

    const cand = new TestClient();
    await cand.call(putProgress, {
      method: "PUT",
      body: {
        applicant_profile: { ...VALID_PROFILE, role_track: "Python / AI Intern" },
        step2_completed: true,
      },
    });

    const trackQs = await cand.call(getQuestions, {
      url: "http://localhost/api/interview/questions?track=Python%20%2F%20AI%20Intern",
    });
    expect(trackQs.status).toBe(200);
    expect(trackQs.json[0].question).toContain("RAG");

    const submitted = await cand.call(verifySubmission, {
      method: "POST",
      body: {
        github_url: "https://github.com/test-applicant/rag-eval",
        video_filename: "walkthrough-live.webm",
        video_duration_sec: 142,
      },
    });
    expect(submitted.status).toBe(200);
    expect(submitted.json.candidate.video_duration_sec).toBe(142);

    const exported = await cand.call(getProgress, {
      url: "http://localhost/api/progress?export=true",
    });
    expect(exported.status).toBe(200);
    expect(exported.res.headers.get("content-disposition")).toContain("attachment;");
    expect(exported.json.compliance_notice).toContain("DPDP");

    const rec = TestClient.recruiter();
    const overrideRes = await rec.call(decideCandidate, {
      method: "PATCH",
      params: { id: "APP-2026-104" },
      body: {
        decision: "more_evidence",
        override_note: "Checking audit trail recording for recruiter override.",
      },
    });
    expect(overrideRes.status).toBe(200);

    await cand.call(deleteProgress, { method: "DELETE" });

    const logs = await rec.call(getAudit);
    expect(logs.status).toBe(200);
    const actions = logs.json.map((e: { action: string }) => e.action);
    expect(actions).toContain("SUBMISSION_VERIFIED");
    expect(actions).toContain("RECRUITER_BAND_OVERRIDE");
    expect(actions).toContain("DPDP_DATA_ERASURE");
  });
});
