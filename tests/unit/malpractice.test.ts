import { describe, expect, it } from "vitest";
import { evaluateMalpracticeSignals } from "@/lib/server/malpractice";

describe("candidate malpractice signal evaluator", () => {
  it("marks original typed answers with no switches as clean", () => {
    const res = evaluateMalpracticeSignals({
      answerText: "I added a unique constraint on idempotency_key inside a SQL transaction block.",
      pasteCount: 0,
      pastedChars: 0,
      tabSwitchCount: 0,
    });
    expect(res.risk_level).toBe("clean");
    expect(res.auto_ban).toBe(false);
    expect(res.signals).toHaveLength(0);
  });

  it("flags pasted AI boilerplate and multiple tab switches for human review", () => {
    const text = "Certainly! Here is a step-by-step explanation of how database transactions work in general across distributed systems.";
    const res = evaluateMalpracticeSignals({
      answerText: text,
      pasteCount: 2,
      pastedChars: text.length,
      tabSwitchCount: 4,
    });
    expect(res.risk_level).toBe("high_risk");
    expect(res.auto_ban).toBe(false);
    expect(res.signals.length).toBeGreaterThanOrEqual(2);
  });

  it("flags high cross-submission similarity", () => {
    const res = evaluateMalpracticeSignals({
      answerText: "My ledger reconciliation submission.",
      codeSimilarityPct: 92,
    });
    expect(res.risk_level).toBe("high_risk");
    expect(res.signals.some((s) => s.includes("similarity"))).toBe(true);
  });
});
