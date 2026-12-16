"use client";

import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { usePortal } from "@/components/shared/portal-provider";
import { cn } from "@/lib/utils";
import type { StepStatus } from "@/lib/types";

export function useCandidateStepStatuses() {
  const { progress } = usePortal();
  const s1: StepStatus = progress.step1_completed ? "completed" : "active";
  const s2: StepStatus = progress.step2_completed
    ? "completed"
    : progress.step1_completed
    ? "active"
    : "locked";
  const s3: StepStatus = progress.step3_completed
    ? "completed"
    : progress.step2_completed
    ? "active"
    : "locked";
  const s4: StepStatus = progress.step4_completed
    ? "completed"
    : progress.step3_completed
    ? "active"
    : "locked";

  return { s1, s2, s3, s4 };
}

export function CandidateMiniStepper({ activeStep }: { activeStep: 1 | 2 | 3 | 4 }) {
  const { s1, s2, s3, s4 } = useCandidateStepStatuses();
  const items = [
    { num: 1, title: "Apply", href: "/apply", status: s1 },
    { num: 2, title: "Complete Task", href: "/task", status: s2 },
    { num: 3, title: "Submit Task", href: "/submit", status: s3 },
    { num: 4, title: "Video Interview", href: "/interview", status: s4 },
  ] as const;

  const completedSteps = [s1, s2, s3, s4].filter((s) => s === "completed").length;

  return (
    <div className="mb-8 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs">
      <div className="mb-2.5 flex items-center justify-between text-[11px] font-medium text-[#64748B]">
        <span>Candidate Proof-of-Work Progress</span>
        <span className="tabular-nums-data font-mono font-semibold text-[#0F172A]">
          {completedSteps}/4 Completed
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map((item) => {
          const isCurrent = item.num === activeStep;
          const isCompleted = item.status === "completed";
          const isLocked = item.status === "locked";
          return (
            <Link
              key={item.num}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors",
                isCurrent
                  ? "bg-[#FCE7F3] text-[#D90368]"
                  : isCompleted
                  ? "bg-emerald-50/70 text-[#059669]"
                  : "text-[#6B7280] hover:bg-gray-50"
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                  isCurrent
                    ? "bg-[#D90368] text-white"
                    : isCompleted
                    ? "bg-[#059669] text-white"
                    : "bg-gray-200 text-[#6B7280]"
                )}
              >
                {isCompleted ? (
                  <Check className="h-3.5 w-3.5" />
                ) : isLocked ? (
                  <Lock className="h-3 w-3" />
                ) : (
                  item.num
                )}
              </span>
              <span className="truncate">{item.title}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
