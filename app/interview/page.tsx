"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Keyboard,
  Mic,
  ShieldCheck,
  Square,
  Timer,
  Video,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { CandidateMiniStepper } from "@/components/candidate/process-stepper";
import { useIntegrityGuard } from "@/components/candidate/use-integrity-guard";
import { usePortal } from "@/components/shared/portal-provider";
import { fetchAdaptiveQuestions } from "@/lib/api";
import {
  isValidAnswer,
  MIN_RECORDED_ANSWER_SEC,
  MIN_TEXT_ANSWER_CHARS,
} from "@/lib/answer-rules";
import type { AdaptiveQuestion } from "@/lib/types";
import { cn, formatTimestamp } from "@/lib/utils";

export default function InterviewPage() {
  const router = useRouter();
  const { hydrated, progress, updateProgress, toast } = usePortal();

  const [questions, setQuestions] = useState<AdaptiveQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [mode, setMode] = useState<"video" | "audio" | "text">("video");
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [textDraft, setTextDraft] = useState("");
  const [answers, setAnswers] = useState(progress.interview_answers);
  const integrity = useIntegrityGuard(hydrated);

  useEffect(() => {
    if (!hydrated) return;
    setAnswers(progress.interview_answers);
  }, [hydrated, progress.interview_answers]);

  useEffect(() => {
    if (!hydrated) return;
    let mounted = true;
    fetchAdaptiveQuestions(progress.applicant_profile.role_track).then((data) => {
      if (mounted) {
        setQuestions(data);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [hydrated, progress.applicant_profile.role_track]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  const currentQuestion = questions[currentIndex];
  const currentSaved = currentQuestion ? answers[currentQuestion.id] : undefined;

  useEffect(() => {
    if (!currentQuestion) return;
    const existing = answers[currentQuestion.id];
    setIsRecording(false);
    setElapsedSec(existing?.duration_sec ?? 0);
    setTextDraft(existing?.transcript_or_note ?? "");
    if (existing?.mode) setMode(existing.mode);
  }, [currentIndex, currentQuestion, answers]);

  const toggleRecording = () => {
    if (!currentQuestion) return;
    if (isRecording) {
      setIsRecording(false);
      const savedSec = elapsedSec;
      if (savedSec < MIN_RECORDED_ANSWER_SEC) {
        toast({
          title: "Recording too short",
          description: `Record at least ${MIN_RECORDED_ANSWER_SEC} seconds so your answer counts as evidence.`,
          variant: "error",
        });
        return;
      }
      const updated = {
        ...answers,
        [currentQuestion.id]: {
          mode,
          transcript_or_note:
            textDraft.trim() ||
            `Recorded ${mode} explanation (${formatTimestamp(savedSec)}) addressing ${currentQuestion.timestamp_ref}.`,
          duration_sec: savedSec,
          recorded: true,
        },
      };
      setAnswers(updated);
      updateProgress((prev) => ({
        ...prev,
        interview_answers: updated,
      }));
      toast({
        title: `Question ${currentIndex + 1} response saved`,
        description: `Captured ${formatTimestamp(savedSec)} (${mode} mode).`,
        variant: "success",
      });
    } else {
      setElapsedSec(0);
      setIsRecording(true);
    }
  };

  const saveTextAnswer = () => {
    if (!currentQuestion) return;
    if (textDraft.trim().length < MIN_TEXT_ANSWER_CHARS) {
      toast({
        title: "Response too short",
        description: "Please write at least 20 characters explaining your implementation.",
        variant: "error",
      });
      return;
    }
    const updated = {
      ...answers,
      [currentQuestion.id]: {
        mode: "text" as const,
        transcript_or_note: textDraft.trim(),
        duration_sec: Math.max(25, Math.round(textDraft.trim().length / 4)),
        recorded: true,
      },
    };
    setAnswers(updated);
    updateProgress((prev) => ({
      ...prev,
      interview_answers: updated,
    }));
    toast({
      title: `Question ${currentIndex + 1} text response saved`,
      variant: "success",
    });
  };

  const allAnswered =
    questions.length > 0 &&
    questions.every((q) => isValidAnswer(answers[q.id]));

  const finishInterview = () => {
    updateProgress((prev) => ({
      ...prev,
      step4_completed: true,
      interview_answers: answers,
    }));
    toast({
      title: "Step 4 completed!",
      description:
        "Your adaptive responses are attached to your STAR brief. Opening your Growth & CareerFlow Hub.",
      variant: "success",
    });
    router.push("/candidate/dashboard");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <CandidateMiniStepper activeStep={4} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="default">Step 4 of 4 • Adaptive Probing</Badge>
          <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
            Adaptive STAR Follow-Up Interview
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            3 targeted questions generated directly from your Step 3 walkthrough
            gaps. No facial emotion or eye-contact tracking is ever used.
          </p>
        </div>
        <Badge variant="emerald">
          <ShieldCheck className="h-3.5 w-3.5" />
          Accessibility Text Mode Included
        </Badge>
      </div>

      {loading || !currentQuestion ? (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Progress header */}
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-[#111827]">
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <div className="flex gap-1.5">
                  {questions.map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={cn(
                        "h-7 rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                        idx === currentIndex
                          ? "bg-[#1E3A8A] text-white"
                          : answers[q.id]?.recorded
                          ? "bg-emerald-50 text-[#059669]"
                          : "bg-gray-100 text-[#6B7280]"
                      )}
                    >
                      Q{idx + 1}
                    </button>
                  ))}
                </div>
              </div>
              <span className="text-xs text-[#6B7280]">
                {Object.values(answers).filter((a) => a.recorded).length} of{" "}
                {questions.length} answered
              </span>
            </div>
            <Progress
              className="mt-3"
              value={
                (Object.values(answers).filter((a) => a.recorded).length /
                  questions.length) *
                100
              }
            />
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Prompt Card */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="default">
                    References Walkthrough [{currentQuestion.timestamp_ref}]
                  </Badge>
                  {currentSaved?.recorded && (
                    <Badge variant="emerald">
                      <CheckCircle2 className="h-3 w-3" />
                      Recorded
                    </Badge>
                  )}
                </div>
                <CardTitle className="mt-2 text-lg leading-snug">
                  {currentQuestion.question}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs text-[#92400E]">
                  <p className="font-semibold">Why AI asked this:</p>
                  <p className="mt-1 leading-relaxed">
                    {currentQuestion.context_gap}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] bg-gray-50 p-3.5 text-xs text-[#6B7280]">
                  <p className="font-semibold text-[#111827]">
                    Evaluation Focus
                  </p>
                  <p className="mt-1">
                    Only the technical accuracy and personal ownership in your
                    explanation are reviewed. Background, accent, gaze, and
                    facial expressions are never scored.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Recorder / Accessibility Fallback Card */}
            <Card className="lg:col-span-7">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>Response Capture</CardTitle>
                    <CardDescription>
                      Choose Video, Audio-only, or Text accessibility mode.
                    </CardDescription>
                  </div>
                  <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-gray-50 p-1">
                    {(
                      [
                        { id: "video", label: "Video", icon: Video },
                        { id: "audio", label: "Audio", icon: Mic },
                        { id: "text", label: "Text Fallback", icon: Keyboard },
                      ] as const
                    ).map((m) => {
                      const MIcon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            if (!isRecording) setMode(m.id);
                          }}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                            mode === m.id
                              ? "bg-white text-[#1E3A8A] shadow-xs"
                              : "text-[#6B7280]"
                          )}
                        >
                          <MIcon className="h-3.5 w-3.5" />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {mode !== "text" ? (
                  <>
                    <div className="relative flex h-56 flex-col items-center justify-center rounded-2xl bg-[#0F1115] p-6 text-white">
                      {/* Status pills */}
                      <div className="absolute left-4 top-4 flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium">
                          <Mic className="h-3 w-3 text-emerald-400" />
                          Mic Ready
                        </span>
                        {mode === "video" && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium">
                            <Camera className="h-3 w-3 text-emerald-400" />
                            Camera Ready
                          </span>
                        )}
                      </div>
                      <div className="absolute right-4 top-4 flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-mono text-xs">
                        <Timer className="h-3.5 w-3.5 text-[#60A5FA]" />
                        {formatTimestamp(elapsedSec)} /{" "}
                        {formatTimestamp(currentQuestion.recommended_duration_sec)}
                      </div>

                      <div
                        className={cn(
                          "flex h-16 w-16 items-center justify-center rounded-full border-2",
                          isRecording
                            ? "animate-pulse border-[#1E3A8A] bg-[#1E3A8A]/20 text-[#60A5FA]"
                            : "border-white/20 bg-white/5 text-gray-300"
                        )}
                      >
                        {mode === "video" ? (
                          <Video className="h-7 w-7" />
                        ) : (
                          <Mic className="h-7 w-7" />
                        )}
                      </div>
                      <p className="mt-3 text-sm font-medium">
                        {isRecording
                          ? "Recording your technical walkthrough answer..."
                          : currentSaved?.recorded
                          ? "Answer captured — record again anytime to replace"
                          : "Click Start Recording when ready"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Button
                        type="button"
                        variant={isRecording ? "destructive" : "default"}
                        onClick={toggleRecording}
                      >
                        {isRecording ? (
                          <>
                            <Square className="h-4 w-4" />
                            Stop &amp; Save Response
                          </>
                        ) : (
                          <>
                            <Mic className="h-4 w-4" />
                            {currentSaved?.recorded
                              ? "Re-record Answer"
                              : "Start Recording"}
                          </>
                        )}
                      </Button>

                      <span className="text-xs text-[#6B7280]">
                        Recommended length:{" "}
                        {currentQuestion.recommended_duration_sec}s
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <Textarea
                      value={textDraft}
                      onChange={(e) => setTextDraft(e.target.value)}
                      onPaste={integrity.handlePaste}
                      className="min-h-[170px]"
                      placeholder="Write your clear technical explanation (e.g., exact SQL constraint, transaction block, or index details)..."
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                          integrity.riskLevel === "review"
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800"
                        )}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {integrity.riskLevel === "review"
                          ? `Review signal: ${integrity.pasteCount} paste / ${integrity.tabSwitchCount} tab switch (logged for human review only)`
                          : "Integrity clean • Zero biometrics • Originality monitored"}
                      </span>
                      <Button type="button" onClick={saveTextAnswer}>
                        Save Text Answer
                      </Button>
                    </div>
                  </div>
                )}

                {currentSaved?.recorded && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-[#065F46]">
                    <strong>Saved ({currentSaved.mode}):</strong>{" "}
                    {currentSaved.transcript_or_note}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href="/submit">Back to Step 3</Link>
              </Button>
              {currentIndex > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCurrentIndex((i) => i - 1)}
                >
                  Previous Question
                </Button>
              )}
            </div>

            <div className="flex gap-2">
              {currentIndex < questions.length - 1 ? (
                <Button
                  type="button"
                  variant="blush"
                  onClick={() => setCurrentIndex((i) => i + 1)}
                >
                  Next Question
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="lg"
                  disabled={!allAnswered}
                  onClick={finishInterview}
                >
                  Complete Step 4 &amp; Open Growth Hub
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
