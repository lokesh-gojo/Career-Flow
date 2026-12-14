"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import {
  fetchCandidates,
  fetchPortalProgressApi,
  resetPortalProgressApi,
  savePortalProgressApi,
  toggleCandidateCounterfactualApi,
} from "@/lib/api";
import {
  INITIAL_CANDIDATES,
  INITIAL_CANDIDATE_PROGRESS,
} from "@/lib/mock-data";
import type {
  CandidatePortalProgress,
  CandidateRecord,
  RecruiterDecision,
  UserRole,
} from "@/lib/types";

interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "warning" | "error" | "info";
}

interface PortalContextValue {
  role: UserRole;
  setRole: (role: UserRole, navigate?: boolean) => void;
  proxyBlind: boolean;
  setProxyBlind: (blind: boolean) => void;
  hydrated: boolean;
  progress: CandidatePortalProgress;
  updateProgress: (
    updater: (prev: CandidatePortalProgress) => CandidatePortalProgress
  ) => void;
  resetDemoProgress: () => void;
  candidates: CandidateRecord[];
  refreshCandidates: () => Promise<void>;
  upsertLocalCandidate: (candidate: CandidateRecord) => void;
  updateCandidateDecision: (
    applicantId: string,
    decision: RecruiterDecision,
    overrideNote?: string
  ) => void;
  toggleCandidateCounterfactual: (
    applicantId: string,
    counterfactualId: string
  ) => void;
  toast: (msg: Omit<ToastMessage, "id">) => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [role, setRoleState] = useState<UserRole>(
    pathname?.startsWith("/recruiter") ? "recruiter" : "candidate"
  );
  const [proxyBlind, setProxyBlind] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [progress, setProgress] = useState<CandidatePortalProgress>(
    INITIAL_CANDIDATE_PROGRESS
  );
  const [candidates, setCandidates] =
    useState<CandidateRecord[]>(INITIAL_CANDIDATES);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    if (pathname?.startsWith("/recruiter")) {
      setRoleState("recruiter");
    } else if (
      pathname === "/" ||
      pathname?.startsWith("/apply") ||
      pathname?.startsWith("/task") ||
      pathname?.startsWith("/submit") ||
      pathname?.startsWith("/interview") ||
      pathname?.startsWith("/candidate")
    ) {
      setRoleState("candidate");
    }
  }, [pathname]);

  const refreshCandidates = useCallback(async () => {
    try {
      const list = await fetchCandidates();
      setCandidates(list);
    } catch {
      // Retain existing candidates if backend is temporarily unavailable
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPortalProgressApi().catch(() => null),
      fetchCandidates().catch(() => null),
    ]).then(([serverProgress, serverCandidates]) => {
      if (!active) return;
      if (serverProgress) setProgress(serverProgress);
      if (serverCandidates && serverCandidates.length > 0) {
        setCandidates(serverCandidates);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const upsertLocalCandidate = useCallback((candidate: CandidateRecord) => {
    setCandidates((prev) => {
      const idx = prev.findIndex(
        (c) => c.applicant_id === candidate.applicant_id
      );
      if (idx === -1) return [candidate, ...prev];
      const next = [...prev];
      next[idx] = candidate;
      return next;
    });
  }, []);

  const updateProgress = useCallback(
    (updater: (prev: CandidatePortalProgress) => CandidatePortalProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        void savePortalProgressApi(next)
          .then(({ progress: saved, candidate }) => {
            setProgress(saved);
            if (candidate) {
              upsertLocalCandidate(candidate);
            }
          })
          .catch(() => {
            // Keep optimistic state on transient network failure
          });
        return next;
      });
    },
    [upsertLocalCandidate]
  );

  const resetDemoProgress = useCallback(() => {
    setProgress(INITIAL_CANDIDATE_PROGRESS);
    void resetPortalProgressApi()
      .then(({ progress: resetState }) => {
        setProgress(resetState);
        return refreshCandidates();
      })
      .catch(() => {
        // Ignore transient failure
      });
  }, [refreshCandidates]);

  const setRole = useCallback(
    (nextRole: UserRole, navigate = true) => {
      setRoleState(nextRole);
      if (navigate) {
        router.push(nextRole === "recruiter" ? "/recruiter/dashboard" : "/");
      }
    },
    [router]
  );

  const updateCandidateDecision = useCallback(
    (
      applicantId: string,
      decision: RecruiterDecision,
      overrideNote?: string
    ) => {
      const stageMap: Record<RecruiterDecision, string> = {
        pending: "Pending Review",
        shortlisted: "Shortlisted • Interview Confirmed",
        more_evidence: "Requested Follow-Up Evidence",
        rejected: "Closed • Feedback Dispatched",
      };
      setCandidates((prev) =>
        prev.map((c) =>
          c.applicant_id === applicantId
            ? {
                ...c,
                recruiter_decision: decision,
                override_note: overrideNote ?? c.override_note,
                stage_status: stageMap[decision],
              }
            : c
        )
      );
    },
    []
  );

  const toggleCandidateCounterfactual = useCallback(
    (applicantId: string, counterfactualId: string) => {
      setCandidates((prev) =>
        prev.map((c) =>
          c.applicant_id === applicantId
            ? {
                ...c,
                counterfactuals: c.counterfactuals.map((item) =>
                  item.id === counterfactualId
                    ? { ...item, completed: !item.completed }
                    : item
                ),
              }
            : c
        )
      );
      void toggleCandidateCounterfactualApi(applicantId, counterfactualId)
        .then(({ candidate }) => {
          if (candidate) upsertLocalCandidate(candidate);
        })
        .catch(() => {
          // Optimistic state retained
        });
    },
    [upsertLocalCandidate]
  );

  const toast = useCallback((msg: Omit<ToastMessage, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...msg, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const value = useMemo<PortalContextValue>(
    () => ({
      role,
      setRole,
      proxyBlind,
      setProxyBlind,
      hydrated,
      progress,
      updateProgress,
      resetDemoProgress,
      candidates,
      refreshCandidates,
      upsertLocalCandidate,
      updateCandidateDecision,
      toggleCandidateCounterfactual,
      toast,
    }),
    [
      role,
      setRole,
      proxyBlind,
      hydrated,
      progress,
      updateProgress,
      resetDemoProgress,
      candidates,
      refreshCandidates,
      upsertLocalCandidate,
      updateCandidateDecision,
      toggleCandidateCounterfactual,
      toast,
    ]
  );

  return (
    <PortalContext.Provider value={value}>
      {children}
      {/* Toast viewport */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex items-start gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3.5 shadow-lg"
          >
            {t.variant === "error" || t.variant === "warning" ? (
              <AlertTriangle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  t.variant === "error" ? "text-[#DC2626]" : "text-[#D97706]"
                }`}
              />
            ) : t.variant === "info" ? (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A8A]" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
            )}
            <div className="flex-1 text-xs">
              <p className="font-semibold text-[#111827]">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-[#6B7280]">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) => prev.filter((item) => item.id !== t.id))
              }
              aria-label="Dismiss notification"
              className="text-gray-400 hover:text-gray-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </PortalContext.Provider>
  );
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error("usePortal must be used inside PortalProvider");
  }
  return ctx;
}
