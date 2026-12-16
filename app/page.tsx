"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  FileText,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Video,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { TiltCard3D } from "@/components/ui/tilt-card-3d";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CountdownBadge } from "@/components/shared/countdown-badge";
import { EvidencePrism3D } from "@/components/shared/evidence-prism-3d";
import { usePortal } from "@/components/shared/portal-provider";
import { useCandidateStepStatuses } from "@/components/candidate/process-stepper";
import { ROLE_METADATA } from "@/lib/mock-data";
import type { StepStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

function statusBadge(status: StepStatus) {
  switch (status) {
    case "completed":
      return <Badge variant="emerald">Completed</Badge>;
    case "active":
      return <Badge variant="default">Active</Badge>;
    case "deadline_passed":
      return <Badge variant="rose">Deadline Passed</Badge>;
    case "locked":
    default:
      return <Badge variant="neutral">Locked</Badge>;
  }
}

export default function HomePage() {
  const { progress, resetDemoProgress, toast } = usePortal();
  const { s1, s2, s3, s4 } = useCandidateStepStatuses();
  const [simulateExpired, setSimulateExpired] = useState(false);

  const effectiveDeadline = simulateExpired
    ? "2026-01-01T00:00:00Z"
    : ROLE_METADATA.deadlineIso;

  const steps: Array<{
    num: number;
    title: string;
    href: string;
    description: string;
    detail: string;
    status: StepStatus;
    icon: React.ComponentType<{ className?: string }>;
    showCountdown?: boolean;
  }> = [
    {
      num: 1,
      title: "Apply",
      href: "/apply",
      description:
        "Share basic details, motivation, and review our AI transparency notice.",
      detail: "Native form + consent • 2 mins",
      status: s1,
      icon: FileText,
      showCountdown: true,
    },
    {
      num: 2,
      title: "Complete Task",
      href: "/task",
      description:
        "Review the practical coding/LMS task, starter repo, and transparent fair rubric.",
      detail: "4–6 hr practical build • Fair rubric",
      status: s2,
      icon: Code2,
    },
    {
      num: 3,
      title: "Submit Task",
      href: "/submit",
      description:
        "Submit your GitHub repo URL and a 5–15 min walkthrough recording.",
      detail: "Privacy shield + STAR brief",
      status: simulateExpired && s3 !== "completed" ? "deadline_passed" : s3,
      icon: UploadCloud,
      showCountdown: true,
    },
    {
      num: 4,
      title: "Video Interview",
      href: "/interview",
      description:
        "Answer 3 adaptive AI follow-up questions grounded in your Step 3 work.",
      detail: "3 probing questions • Text fallback",
      status: s4,
      icon: Video,
    },
  ];

  const completedCount = [
    progress.step1_completed,
    progress.step2_completed,
    progress.step3_completed,
    progress.step4_completed,
  ].filter(Boolean).length;

  const activeStepItem =
    steps.find((st) => st.status === "active") ?? steps[steps.length - 1];

  return (
    <div className="ambient-grid">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        {/* Split 3D Hero Stage */}
        <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#FBCFE8] bg-[#FCE7F3] px-3.5 py-1 text-xs font-semibold text-[#D90368] shadow-2xs">
              <Sparkles className="h-3.5 w-3.5" />
              {ROLE_METADATA.roleTitle}
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl lg:text-5xl">
              Application Process
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#475569] sm:text-lg">
              Simple, skills-focused process. Verified by real work, not resumes —
              complete your build, record a 60s-ready walkthrough, and unlock live
              job matches.
            </p>

            {/* Progress & Primary Resume CTA */}
            <div className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="tabular-nums-data inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                  <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                  {completedCount} of 4 steps completed
                </span>
                <CountdownBadge deadlineIso={effectiveDeadline} />
              </div>
              <Progress
                value={(completedCount / 4) * 100}
                className="mt-3 h-2"
              />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link href={activeStepItem.href}>
                    {completedCount === 4
                      ? "Open Candidate Growth Hub"
                      : `Resume Step ${activeStepItem.num}: ${activeStepItem.title}`}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/task">Preview Task &amp; Rubric</Link>
                </Button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <EvidencePrism3D
              statuses={{ s1, s2, s3, s4 }}
              completedCount={completedCount}
            />
          </div>
        </section>

        {/* 4-Step Horizontal Stepper Grid */}
        <section className="relative mt-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-12 right-12 top-11 hidden h-[2px] bg-gradient-to-r from-[#FBCFE8] via-[#E2E8F0] to-[#FBCFE8] lg:block"
          />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => {
              const Icon = step.icon;
              const isLocked = step.status === "locked";
              const isPassed = step.status === "deadline_passed";
              const isCompleted = step.status === "completed";
              const isActive = step.status === "active";

              return (
                <TiltCard3D
                  key={step.num}
                  glowColor={isCompleted ? "emerald" : "magenta"}
                  className="flex"
                >
                  <Card
                    className={cn(
                      "relative flex w-full flex-col justify-between p-6 transition-shadow duration-200 hover:shadow-md",
                      isActive && "border-[#D90368]/45 ring-2 ring-[#D90368]/10",
                      isCompleted && "border-emerald-200"
                    )}
                  >
                    <div>
                      {/* Step Badge & Status */}
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={cn(
                            "relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold shadow-xs",
                            isCompleted
                              ? "bg-[#059669] text-white"
                              : isLocked || isPassed
                              ? "bg-gray-200 text-[#64748B]"
                              : "bg-[#D90368] text-white"
                          )}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="h-5 w-5" />
                          ) : isLocked ? (
                            <Lock className="h-4 w-4" />
                          ) : (
                            step.num
                          )}
                        </div>
                        {statusBadge(step.status)}
                      </div>

                      {/* Blush Icon Box */}
                      <div className="mt-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#FCE7F3] text-[#D90368]">
                        <Icon className="h-5 w-5" />
                      </div>

                      <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">
                        {step.title}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                        {step.description}
                      </p>
                    </div>

                    <div className="mt-6 space-y-3 border-t border-[#E2E8F0] pt-4">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                        <span>{step.detail}</span>
                      </div>
                      {step.showCountdown && (
                        <div>
                          <CountdownBadge deadlineIso={effectiveDeadline} compact />
                        </div>
                      )}
                      <Button
                        asChild
                        variant={
                          isActive
                            ? "default"
                            : isCompleted
                            ? "outline"
                            : isPassed
                            ? "outline"
                            : "blush"
                        }
                        className="w-full justify-between"
                      >
                        <Link href={step.href}>
                          <span>
                            {isCompleted
                              ? "Review Step"
                              : isActive
                              ? `Continue Step ${step.num}`
                              : isPassed
                              ? "Submission Locked"
                              : `Preview Step ${step.num}`}
                          </span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </Card>
                </TiltCard3D>
              );
            })}
          </div>
        </section>

      {/* Centered Role Metadata Pill */}
      <div className="mt-10 flex justify-center">
        <div className="inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-full border border-[#E5E7EB] bg-white px-6 py-3 text-xs font-medium text-[#6B7280] shadow-xs">
          <span>
            <strong className="text-[#111827]">Mode:</strong>{" "}
            {ROLE_METADATA.mode}
          </span>
          <span className="text-gray-300">•</span>
          <span>
            <strong className="text-[#111827]">Location:</strong>{" "}
            {ROLE_METADATA.location}
          </span>
          <span className="text-gray-300">•</span>
          <span>
            <strong className="text-[#111827]">Track:</strong>{" "}
            {ROLE_METADATA.track}
          </span>
        </div>
      </div>

      {/* Growth Hub & Demo Controls */}
      <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="flex flex-col justify-between p-6 lg:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D90368]">
                <ClipboardCheck className="h-4 w-4" />
                Candidate Growth &amp; CareerFlow AI Hub
              </div>
              <h3 className="text-lg font-semibold text-[#111827]">
                Actionable Counterfactuals, Skill Badges &amp; Hybrid Job Matches
              </h3>
              <p className="text-sm text-[#6B7280]">
                Inspect exact missing proof needed to move up a band, download
                verifiable QR skill badges, and explore matched live &amp; adjacent roles.
              </p>
            </div>
            <Button asChild size="lg" className="shrink-0">
              <Link href="/candidate/dashboard">
                Open Growth Hub
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </Card>

        <Card className="flex flex-col justify-between bg-gray-50/70 p-6">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A]">
              <ShieldCheck className="h-4 w-4" />
              Interactive Demo Controls
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280]">
              Test deadline-lock states or reset your 4-step candidate progress
              while exploring the portal.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSimulateExpired((v) => !v)}
            >
              {simulateExpired ? "Restore Live Deadline" : "Test Deadline Lock"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                resetDemoProgress();
                setSimulateExpired(false);
                toast({
                  title: "Candidate flow reset",
                  description: "All 4 steps returned to initial state.",
                  variant: "info",
                });
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Progress
            </Button>
          </div>
        </Card>
      </section>
      </div>
    </div>
  );
}
