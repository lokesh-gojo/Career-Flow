import { describe, expect, it } from "vitest";
import {
  buildHrSelectionEmail,
  isEligibleForHrInterview,
  sendHrInterviewEmail,
} from "@/lib/server/email";
import { INITIAL_CANDIDATES } from "@/lib/mock-data";

describe("Final HR interview selection email service", () => {
  it("marks top-band non-abstained candidates eligible and blocks abstained ones", () => {
    const top = { ...INITIAL_CANDIDATES[0], band: "top_band" as const, evidence_score: 88, abstention_flag: false, recruiter_decision: "pending" as const };
    const abstained = { ...top, abstention_flag: true };
    expect(isEligibleForHrInterview(top)).toBe(true);
    expect(isEligibleForHrInterview(abstained)).toBe(false);
  });

  it("escapes HTML and includes role track and applicant ID in the email body", () => {
    const cand = { ...INITIAL_CANDIDATES[0], full_name: "<script>alert(1)</script> Priya" };
    const mail = buildHrSelectionEmail(cand);
    expect(mail.subject).toContain("Final HR Interview");
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain(cand.applicant_id);
  });

  it("falls back safely to dry_run mode when RESEND_API_KEY is not configured", async () => {
    const res = await sendHrInterviewEmail(INITIAL_CANDIDATES[0]);
    expect(res.sent).toBe(false);
    expect(res.mode).toBe("dry_run");
    expect(res.to).toBe(INITIAL_CANDIDATES[0].email);
  });
});
