export interface MalpracticeReport {
  risk_level: "clean" | "review" | "high_risk";
  signals: string[];
  paste_ratio_pct: number;
  auto_ban: false;
}

const AI_TEMPLATE_MARKERS = [
  /as an ai language model/i,
  /here is a step-by-step explanation/i,
  /certainly!\s+here(?:'s| is)/i,
  /in summary,\s+we leveraged/i,
];

/**
 * Evaluates copy-paste, tab-switching, and generic pasted-template malpractice signals
 * for human review. Never auto-bans candidates (auto_ban is strictly false).
 */
export function evaluateMalpracticeSignals(input: {
  answerText: string;
  pasteCount?: number;
  pastedChars?: number;
  tabSwitchCount?: number;
  codeSimilarityPct?: number;
}): MalpracticeReport {
  const signals: string[] = [];
  const totalLen = Math.max(1, input.answerText.trim().length);
  const pasted = Math.max(0, input.pastedChars ?? 0);
  const pasteRatio = Math.min(100, Math.round((pasted / totalLen) * 100));

  if ((input.pasteCount ?? 0) >= 2) {
    signals.push(`Multiple paste events detected (${input.pasteCount})`);
  }
  if (pasted >= 120 && pasteRatio >= 60) {
    signals.push(`High pasted-content ratio (${pasteRatio}% of answer)`);
  }
  if ((input.tabSwitchCount ?? 0) >= 3) {
    signals.push(`Frequent tab switches during response (${input.tabSwitchCount})`);
  }
  if ((input.codeSimilarityPct ?? 0) >= 70) {
    signals.push(`High cross-submission similarity (${input.codeSimilarityPct}%)`);
  }
  for (const re of AI_TEMPLATE_MARKERS) {
    if (re.test(input.answerText)) {
      signals.push("Detected generic copy-pasted AI response boilerplate");
      break;
    }
  }

  const riskLevel: MalpracticeReport["risk_level"] =
    signals.length >= 2 || (input.codeSimilarityPct ?? 0) >= 85
      ? "high_risk"
      : signals.length === 1
      ? "review"
      : "clean";

  return {
    risk_level: riskLevel,
    signals,
    paste_ratio_pct: pasteRatio,
    auto_ban: false,
  };
}
