"use client";

import { useCallback, useEffect, useState } from "react";

export interface IntegritySignals {
  pasteCount: number;
  pastedChars: number;
  tabSwitchCount: number;
  riskLevel: "clean" | "review";
}

/**
 * Lightweight, non-biometric integrity monitor for candidate responses.
 * Tracks only paste events and tab-visibility switches (zero camera/emotion/keystroke biometrics)
 * so reviewers can inspect potential copy-paste malpractice fairly.
 */
export function useIntegrityGuard(active: boolean) {
  const [pasteCount, setPasteCount] = useState(0);
  const [pastedChars, setPastedChars] = useState(0);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);

  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    const onVisibilityChange = () => {
      if (document.hidden) {
        setTabSwitchCount((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [active]);

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      const text = e.clipboardData?.getData("text") || "";
      setPasteCount((n) => n + 1);
      setPastedChars((c) => c + text.length);
    },
    []
  );

  const reset = useCallback(() => {
    setPasteCount(0);
    setPastedChars(0);
    setTabSwitchCount(0);
  }, []);

  const riskLevel: "clean" | "review" =
    pasteCount >= 2 || pastedChars >= 120 || tabSwitchCount >= 3
      ? "review"
      : "clean";

  return {
    pasteCount,
    pastedChars,
    tabSwitchCount,
    riskLevel,
    handlePaste,
    reset,
  } as IntegritySignals & {
    handlePaste: (e: React.ClipboardEvent<HTMLTextAreaElement | HTMLInputElement>) => void;
    reset: () => void;
  };
}
