import { describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getTask } from "@/app/api/task/route";
import { GET as getMatches } from "@/app/api/matches/route";
import { GET as getEsco } from "@/app/api/skills/esco/route";
import { GET as getFairness } from "@/app/api/fairness/route";
import { PATCH as toggleProxy } from "@/app/api/fairness/proxies/[id]/route";
import { PATCH as patchEmergingSkill } from "@/app/api/fairness/emerging-skills/[id]/route";
import { GET as getRubric, PUT as putRubric } from "@/app/api/rubric/route";
import { POST as generateRubric } from "@/app/api/rubric/generate/route";
import { TestClient } from "../helpers";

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
