import { describe, expect, it } from "vitest";
import {
  checkCrossSubmissionSimilarity,
  computeTextCosineSimilarity,
} from "@/lib/server/plagiarism";
import { INITIAL_CANDIDATES } from "@/lib/mock-data";

describe("cross-submission plagiarism & similarity detector", () => {
  it("returns 1.0 for identical text and 0 for empty or disjoint text", () => {
    expect(computeTextCosineSimilarity("atomic sql rollback", "atomic sql rollback")).toBeCloseTo(1, 5);
    expect(computeTextCosineSimilarity("", "atomic sql")).toBe(0);
    expect(computeTextCosineSimilarity("python fastapi", "react tailwind")).toBe(0);
  });

  it("flags an exact duplicate GitHub repository URL from another applicant", () => {
    const existing = INITIAL_CANDIDATES[0];
    const res = checkCrossSubmissionSimilarity({
      applicantId: "APP-TEST-999",
      githubUrl: existing.github_url,
      fingerprintText: "ledger reconciliation",
      cohort: INITIAL_CANDIDATES,
    });
    expect(res.flagged).toBe(true);
    expect(res.similarity_pct).toBe(99);
  });

  it("ignores self when comparing against the cohort", () => {
    const self = INITIAL_CANDIDATES[0];
    const res = checkCrossSubmissionSimilarity({
      applicantId: self.applicant_id,
      githubUrl: self.github_url,
      fingerprintText: "unique project description xyz",
      cohort: [self],
    });
    expect(res.flagged).toBe(false);
    expect(res.similarity_pct).toBe(0);
  });
});
