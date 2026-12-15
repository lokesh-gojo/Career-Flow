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
  ApiError,
  fetchCandidates,
  fetchMyCandidate,
  fetchPortalProgressApi,
  resetPortalProgressApi,
  savePortalProgressApi,
  toggleCandidateCounterfactualApi,
} from "@/lib/api";
import { INITIAL_CANDIDATE_PROGRESS } from "@/lib/mock-data";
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
  /** Recruiter view of all candidates (empty unless signed in as a recruiter). */
  candidates: CandidateRecord[];
  /** The signed-in candidate's own evaluation record, if submitted. */
  myCandidate: CandidateRecord | null;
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
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [myCandidate, setMyCandidate] = useState<CandidateRecord | null>(null);
  const isRecruiterRoute =
    Boolean(pathname?.startsWith("/recruiter")) && pathname !== "/recruiter/login";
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
    if (!isRecruiterRoute) return;
    try {
      setCandidates(await fetchCandidates(proxyBlind));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setCandidates([]);
        router.push(`/recruiter/login?next=${encodeURIComponent(pathname || "/recruiter/dashboard")}`);
      }
      // Otherwise keep the current list on a transient failure
    }
  }, [isRecruiterRoute, proxyBlind, router, pathname]);

  // Candidate-side state: own progress and own record.
  useEffect(() => {
    let active = true;
    Promise.all([
      fetchPortalProgressApi().catch(() => null),
      fetchMyCandidate().catch(() => null),
    ]).then(([serverProgress, mine]) => {
      if (!active) return;
      if (serverProgress) setProgress(serverProgress);
      setMyCandidate(mine);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Recruiter-side state: refetch whenever the blind setting changes, so
  // identities never reach the browser while Proxy-Blind is on.
  useEffect(() => {
    if (isRecruiterRoute) {
      void refreshCandidates();
    }
  }, [isRecruiterRoute, refreshCandidates]);

  const upsertLocalCandidate = useCallback((candidate: CandidateRecord) => {
    setMyCandidate((prev) =>
      prev && prev.applicant_id === candidate.applicant_id ? candidate : prev
    );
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
              setMyCandidate(candidate);
            }
          })
          .catch((err) => {
            // Keep optimistic state on a transient network failure, but say so
            // when the server rejected the data.
            if (err instanceof ApiError && err.status < 500) {
              const id = `${Date.now()}-save`;
              setToasts((prev) => [
                ...prev,
                { id, title: "Your changes were not saved", description: err.message, variant: "error" },
              ]);
              setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 6000);
            }
          });
        return next;
      });
    },
    []
  );

  const resetDemoProgress = useCallback(() => {
    setProgress(INITIAL_CANDIDATE_PROGRESS);
    void resetPortalProgressApi()
      .then(({ progress: resetState }) => {
        setProgress(resetState);
        setMyCandidate(null);
      })
      .catch(() => {
        // Ignore transient failure
      });
  }, []);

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
      const flip = (c: CandidateRecord): CandidateRecord => ({
        ...c,
        counterfactuals: c.counterfactuals.map((item) =>
          item.id === counterfactualId ? { ...item, completed: !item.completed } : item
        ),
      });
      setMyCandidate((prev) => (prev && prev.applicant_id === applicantId ? flip(prev) : prev));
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
          if (candidate) {
            setMyCandidate((prev) =>
              prev && prev.applicant_id === candidate.applicant_id ? candidate : prev
            );
            setCandidates((prev) =>
              prev.map((c) => (c.applicant_id === candidate.applicant_id ? candidate : c))
            );
          }
        })
        .catch(() => {
          // Optimistic state retained
        });
    },
    []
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
      myCandidate,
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
      myCandidate,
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
