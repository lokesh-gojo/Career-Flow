"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  Film,
  Loader2,
  Shield,
  Sparkles,
  Square,
  UploadCloud,
  Video,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CandidateMiniStepper } from "@/components/candidate/process-stepper";
import { VideoMonitorAnalyzer } from "@/components/candidate/video-monitor-analyzer";
import { CountdownBadge } from "@/components/shared/countdown-badge";
import { usePortal } from "@/components/shared/portal-provider";
import { verifySubmissionPipelineApi } from "@/lib/api";
import type { GradingRunResult, VideoMonitorTelemetry } from "@/lib/types";
import { ROLE_METADATA } from "@/lib/mock-data";
import { isValidGitHubRepoUrl, isValidOptionalUrl } from "@/lib/utils";
import { cn } from "@/lib/utils";

const PIPELINE_STAGES = [
  {
    id: 1,
    title: "Privacy Shield (PII & bystander redaction)",
    detail: "Scanning video frames & environment variables for API keys, emails, and bystanders.",
    icon: Shield,
  },
  {
    id: 2,
    title: "Plagiarism & Code Clone Check",
    detail: "Comparing AST embeddings via pgvector against public templates & cohort repos.",
    icon: FileCode2,
  },
  {
    id: 3,
    title: "Speech-vs-Screen Authenticity Check",
    detail: "Cross-checking spoken architectural claims against visible IDE & terminal actions.",
    icon: CheckCircle2,
  },
  {
    id: 4,
    title: "STAR 60-Second Brief Generation",
    detail: "Extracting cited Situation, Personal Action, and Measurable Result timestamps.",
    icon: Sparkles,
  },
];

export default function SubmitPage() {
  const { hydrated, progress, updateProgress, upsertLocalCandidate, toast } =
    usePortal();

  const [githubUrl, setGithubUrl] = useState(
    progress.submission.github_url || ""
  );
  const [liveDemoUrl, setLiveDemoUrl] = useState(
    progress.submission.live_demo_url || ""
  );
  const [videoName, setVideoName] = useState(
    progress.submission.video_filename || ""
  );
  const [videoPreviewUrl, setVideoPreviewUrl] = useState(
    progress.submission.video_preview_url || ""
  );
  const [videoDurationSec, setVideoDurationSec] = useState<number | undefined>(
    progress.submission.video_duration_sec
  );
  const [videoTranscript, setVideoTranscript] = useState<string>(
    progress.submission.video_telemetry?.walkthrough_transcript || ""
  );
  const [videoTelemetry, setVideoTelemetry] = useState<
    VideoMonitorTelemetry | undefined
  >(progress.submission.video_telemetry);
  const [gradingResult, setGradingResult] = useState<GradingRunResult | null>(
    null
  );
  const [pipelineChecks, setPipelineChecks] = useState<
    Array<{ id: number; name: string; status: string }>
  >([]);
  const [isScreenRecording, setIsScreenRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<BlobPart[]>([]);
  const recordStartMsRef = useRef<number>(0);
  const activeBlobUrlRef = useRef<string | null>(null);
  const latestSubmissionRef = useRef({
    githubUrl: "",
    liveDemoUrl: "",
    videoName: "",
    videoDurationSec: undefined as number | undefined,
    videoTelemetry: undefined as VideoMonitorTelemetry | undefined,
    videoPreviewUrl: "",
  });
  latestSubmissionRef.current = {
    githubUrl,
    liveDemoUrl,
    videoName,
    videoDurationSec,
    videoTelemetry,
    videoPreviewUrl,
  };

  const revokeBlobUrl = useCallback(() => {
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeBlobUrl();
    };
  }, [revokeBlobUrl]);

  const handleTelemetryReady = useCallback((tele: VideoMonitorTelemetry) => {
    setVideoTelemetry(tele);
    setVideoDurationSec((prev) =>
      prev === tele.duration_sec ? prev : tele.duration_sec
    );
  }, []);
  const [uploadProgress, setUploadProgress] = useState(
    progress.submission.video_filename ? 100 : 0
  );
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [runningPipeline, setRunningPipeline] = useState(false);
  const [activePipelineStage, setActivePipelineStage] = useState<number>(
    progress.submission.pipeline_completed ? 4 : 0
  );
  const [pipelineDone, setPipelineDone] = useState(
    progress.submission.pipeline_completed
  );

  useEffect(() => {
    if (!hydrated) return;
    setGithubUrl(progress.submission.github_url || "");
    setLiveDemoUrl(progress.submission.live_demo_url || "");
    setVideoName(progress.submission.video_filename || "");
    if (progress.submission.video_filename) {
      setUploadProgress(100);
    }
    if (progress.submission.pipeline_completed) {
      setPipelineDone(true);
      setActivePipelineStage(4);
    }
  }, [hydrated, progress.submission]);

  useEffect(() => {
    if (!runningPipeline) return;
    let cancelled = false;
    let step = 1;
    let settledError: unknown = null;
    let hasSettledError = false;
    setPipelineError(null);
    setActivePipelineStage(1);

    const snapshot = latestSubmissionRef.current;
    // Wrap immediately with .then(onFulfilled, onRejected) so a fast 4xx/5xx response
    // never triggers an unhandledrejection overlay while the stepper animates.
    const verifyResultPromise = verifySubmissionPipelineApi({
      github_url: snapshot.githubUrl.trim(),
      live_demo_url: snapshot.liveDemoUrl.trim() || undefined,
      video_filename: snapshot.videoName,
      video_duration_sec: snapshot.videoDurationSec,
      video_telemetry: snapshot.videoTelemetry,
    }).then(
      (data) => ({ ok: true as const, data }),
      (error: unknown) => {
        hasSettledError = true;
        settledError = error;
        return { ok: false as const, error };
      }
    );

    const showFailure = (err: unknown) => {
      const msg =
        err instanceof Error ? err.message : "Could not verify submission.";
      setRunningPipeline(false);
      setActivePipelineStage(0);
      setPipelineError(msg);
      toast({
        title: "Verification failed",
        description: msg,
        variant: "error",
      });
    };

    const interval = setInterval(async () => {
      if (hasSettledError) {
        clearInterval(interval);
        if (!cancelled) showFailure(settledError);
        return;
      }

      step += 1;
      if (step <= 4) {
        if (!cancelled) setActivePipelineStage(step);
      } else {
        clearInterval(interval);
        const outcome = await verifyResultPromise;
        if (cancelled) return;
        if (!outcome.ok) {
          showFailure(outcome.error);
          return;
        }
        const result = outcome.data;
        setRunningPipeline(false);
        setPipelineDone(true);
        setPipelineError(null);
        if (result.grading_run) setGradingResult(result.grading_run);
        if (result.checks) setPipelineChecks(result.checks);
        updateProgress((prev) => ({
          ...prev,
          ...result.progress,
          submission: {
            ...result.progress.submission,
            video_preview_url: latestSubmissionRef.current.videoPreviewUrl,
          },
        }));
        if (result.candidate) {
          upsertLocalCandidate(result.candidate);
        }
        toast({
          title: "AI Video Monitor & Repo Grader complete",
          description: result.grading_run?.repo_signals?.exists
            ? `Repo inspected (${result.grading_run.repo_signals.file_count} files, ${result.grading_run.repo_signals.test_file_count} tests).`
            : "Submission verified and saved. Proceed to Step 4 probing.",
          variant: "success",
        });
      }
    }, 650);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [runningPipeline, updateProgress, upsertLocalCandidate, toast]);

  const simulateUpload = (file: File) => {
    const validType =
      file.type === "video/mp4" ||
      file.type === "video/webm" ||
      /\.(mp4|webm)$/i.test(file.name);
    if (!validType) {
      setErrors((prev) => ({
        ...prev,
        video: "Only MP4 or WebM screen-recording videos are supported.",
      }));
      return;
    }

    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.video;
      return copy;
    });

    revokeBlobUrl();
    const objectUrl = URL.createObjectURL(file);
    activeBlobUrlRef.current = objectUrl;
    setVideoName(file.name);
    setVideoPreviewUrl(objectUrl);
    setUploadProgress(15);

    let pct = 15;
    const timer = setInterval(() => {
      pct += 25;
      if (pct >= 100) {
        setUploadProgress(100);
        clearInterval(timer);
        toast({
          title: "Walkthrough video uploaded",
          description: `${file.name} is ready for privacy redaction & STAR indexing.`,
          variant: "success",
        });
      } else {
        setUploadProgress(pct);
      }
    }, 180);
  };

  useEffect(() => {
    if (!isScreenRecording) return;
    const t = setInterval(() => {
      setRecordingSec(Math.max(1, Math.round((Date.now() - recordStartMsRef.current) / 1000)));
    }, 500);
    return () => clearInterval(t);
  }, [isScreenRecording]);

  const stopScreenRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
    setIsScreenRecording(false);
  };

  const startScreenRecording = async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
      toast({
        title: "Screen capture unavailable",
        description: "Your browser doesn't support getDisplayMedia; upload an MP4/WebM file instead.",
        variant: "warning",
      });
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      recordChunksRef.current = [];
      recordStartMsRef.current = Date.now();
      setRecordingSec(0);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : "video/webm";
      const recorder = new MediaRecorder(displayStream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        displayStream.getTracks().forEach((tr) => tr.stop());
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordStartMsRef.current) / 1000)
        );
        const blob = new Blob(recordChunksRef.current, { type: "video/webm" });
        const file = new File(
          [blob],
          `careerflow-walkthrough-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}.webm`,
          { type: "video/webm" }
        );
        setVideoDurationSec(durationSec);
        setIsScreenRecording(false);
        simulateUpload(file);
      };

      // Stop gracefully if user hits browser's native "Stop sharing" button
      const [videoTrack] = displayStream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => {
          if (recorder.state !== "inactive") recorder.stop();
        };
      }

      recorder.start(500);
      setIsScreenRecording(true);
    } catch {
      setIsScreenRecording(false);
      toast({
        title: "Screen recording cancelled",
        description: "Grant screen-share permission to record a live walkthrough, or upload a file.",
        variant: "info",
      });
    }
  };

  const loadSampleVideo = () => {
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.video;
      return copy;
    });
    revokeBlobUrl();
    setVideoName("aarav-ledger-walkthrough-09m14s.mp4");
    setVideoDurationSec(554);
    setVideoPreviewUrl("sample-walkthrough");
    setUploadProgress(100);
    toast({
      title: "Sample walkthrough attached",
      description: "9m 14s screen recording ready for AI verification pipeline.",
      variant: "info",
    });
  };

  const missingStep1 = hydrated && !progress.step1_completed;
  const missingStep2 = hydrated && progress.step1_completed && !progress.step2_completed;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPipelineError(null);

    if (hydrated && !progress.step1_completed) {
      const msg = "Complete Step 1 (application and AI consent) before submitting.";
      setPipelineError(msg);
      toast({ title: "Step 1 required", description: msg, variant: "warning" });
      return;
    }
    if (hydrated && !progress.step2_completed) {
      const msg = "Review the Step 2 task brief and mark it ready before submitting.";
      setPipelineError(msg);
      toast({ title: "Step 2 required", description: msg, variant: "warning" });
      return;
    }

    const nextErrors: Record<string, string> = {};

    if (!isValidGitHubRepoUrl(githubUrl)) {
      nextErrors.githubUrl =
        "Enter a valid GitHub repository URL (e.g., https://github.com/username/repo-name).";
    }
    if (!isValidOptionalUrl(liveDemoUrl)) {
      nextErrors.liveDemoUrl =
        "Live Demo URL must start with https:// or http://.";
    }
    if (!videoName || uploadProgress < 100) {
      nextErrors.video =
        "Upload a 5–15 min MP4/WebM walkthrough video (or load the sample walkthrough) before submitting.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast({
        title: "Submission validation failed",
        description: "Fix the highlighted repository or video fields.",
        variant: "error",
      });
      return;
    }

    setPipelineDone(false);
    setRunningPipeline(true);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <CandidateMiniStepper activeStep={3} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="default">Step 3 of 4 • Proof-of-Work</Badge>
          <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
            Submit Repository &amp; Walkthrough
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Upload your GitHub repository and 5–15 minute screen walkthrough to
            trigger privacy redaction &amp; STAR brief generation.
          </p>
        </div>
        <CountdownBadge deadlineIso={ROLE_METADATA.deadlineIso} />
      </div>

      {(missingStep1 || missingStep2) && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                {missingStep1
                  ? "Step 1 required before submitting"
                  : "Step 2 review required before submitting"}
              </p>
              <p className="text-xs text-amber-800">
                {missingStep1
                  ? "Complete your application and AI Transparency & DPDP consent first."
                  : "Open the task brief and mark it ready before running the verification pipeline."}
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline" className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100">
            <Link href={missingStep1 ? "/apply" : "/task"}>
              {missingStep1 ? "Go to Step 1: Apply" : "Go to Step 2: Task"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      )}

      {pipelineError && !missingStep1 && !missingStep2 && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>{pipelineError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Code &amp; Live Demo Links</CardTitle>
            <CardDescription>
              Make sure your repository includes README setup instructions and
              passing test output.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <label
                htmlFor="submit-github-url"
                className="mb-1.5 block text-xs font-semibold text-[#111827]"
              >
                GitHub Repository URL *
              </label>
              <Input
                id="submit-github-url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/username/ledger-reconcile"
              />
              {errors.githubUrl && (
                <p className="mt-1 flex items-center gap-1 text-xs text-[#DC2626]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {errors.githubUrl}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="submit-demo-url"
                className="mb-1.5 block text-xs font-semibold text-[#111827]"
              >
                Live Demo URL (Optional)
              </label>
              <Input
                id="submit-demo-url"
                value={liveDemoUrl}
                onChange={(e) => setLiveDemoUrl(e.target.value)}
                placeholder="https://your-ledger-demo.vercel.app"
              />
              {errors.liveDemoUrl && (
                <p className="mt-1 flex items-center gap-1 text-xs text-[#DC2626]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {errors.liveDemoUrl}
                </p>
              )}
            </div>

            {/* Drag-and-drop video uploader */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-[#111827]">
                  5–15 Min Screen-Recording Walkthrough (MP4 / WebM) *
                </label>
                <button
                  type="button"
                  onClick={loadSampleVideo}
                  className="text-xs font-medium text-[#D90368] hover:underline cursor-pointer"
                >
                  Load sample demo video
                </button>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) simulateUpload(file);
                }}
                className={cn(
                  "rounded-2xl border-2 border-dashed p-6 text-center transition-colors",
                  isDragging
                    ? "border-[#D90368] bg-[#FCE7F3]/40"
                    : "border-[#D1D5DB] bg-gray-50/70"
                )}
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCE7F3] text-[#D90368]">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#111827]">
                  Drag and drop your MP4 or WebM walkthrough here
                </p>
                <p className="mt-1 text-xs text-[#6B7280]">
                  Show your code editor, SQL query execution, and live UI. PII &amp;
                  credentials are automatically redacted.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#111827] shadow-xs hover:bg-gray-50">
                    <span>Browse Video File</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,.mp4,.webm"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) simulateUpload(file);
                      }}
                      className="sr-only"
                    />
                  </label>

                  {isScreenRecording ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={stopScreenRecording}
                      className="bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                    >
                      <Square className="h-3.5 w-3.5" />
                      Stop Recording ({Math.floor(recordingSec / 60)}:
                      {String(recordingSec % 60).padStart(2, "0")})
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={startScreenRecording}
                    >
                      <Video className="h-3.5 w-3.5 text-[#D90368]" />
                      Record Screen In-Browser
                    </Button>
                  )}
                </div>
              </div>

              {errors.video && (
                <p className="mt-2 flex items-center gap-1 text-xs text-[#DC2626]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {errors.video}
                </p>
              )}

              {videoName && (
                <div className="mt-4 space-y-3 rounded-xl border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-medium text-[#111827]">
                      <Film className="h-4 w-4 text-[#D90368]" />
                      <span>{videoName}</span>
                    </div>
                    <Badge
                      variant={uploadProgress === 100 ? "emerald" : "default"}
                    >
                      {uploadProgress === 100
                        ? "Uploaded"
                        : `${uploadProgress}%`}
                    </Badge>
                  </div>
                  <Progress value={uploadProgress} />

                  {uploadProgress === 100 &&
                    videoPreviewUrl &&
                    videoPreviewUrl !== "sample-walkthrough" && (
                      <video
                        src={videoPreviewUrl}
                        controls
                        onLoadedMetadata={(e) => {
                          const d = e.currentTarget.duration;
                          if (Number.isFinite(d) && d > 0) {
                            setVideoDurationSec(Math.round(d));
                          }
                        }}
                        className="mt-2 max-h-60 w-full rounded-xl bg-black object-contain"
                      />
                    )}
                  {uploadProgress === 100 &&
                    videoPreviewUrl === "sample-walkthrough" && (
                      <div className="flex items-center justify-between rounded-xl bg-[#0F1115] px-4 py-3 text-xs text-gray-300">
                        <span>
                          Sample Walkthrough Preview • 09:14 • 1080p Screen + Mic
                        </span>
                        <Badge variant="emerald">Privacy Ready</Badge>
                      </div>
                    )}

                  {uploadProgress === 100 && videoPreviewUrl && (
                    <VideoMonitorAnalyzer
                      videoUrl={videoPreviewUrl}
                      videoFilename={videoName}
                      durationFallbackSec={videoDurationSec ?? 554}
                      transcript={videoTranscript}
                      onTranscriptChange={setVideoTranscript}
                      onTelemetryReady={handleTelemetryReady}
                    />
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Submit / Run Pipeline */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="outline">
            <Link href="/task">Back to Step 2</Link>
          </Button>
          <Button
            type="submit"
            size="lg"
            disabled={runningPipeline}
          >
            {runningPipeline ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Running AI Verification Pipeline...
              </>
            ) : pipelineDone ? (
              "Re-run Verification Pipeline"
            ) : (
              "Submit & Run Verification Pipeline"
            )}
          </Button>
        </div>
      </form>

      {/* AI Verification Pipeline Stepper */}
      {(runningPipeline || pipelineDone) && (
        <Card className="mt-8 border-[#D90368]/30">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Live AI Verification Pipeline</CardTitle>
                <CardDescription>
                  Preparing your blind-review brief and adaptive follow-up
                  questions.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {pipelineDone &&
                pipelineChecks.some((c) => c.status === "verified") ? (
                  <Badge variant="emerald">
                    Live AI Verified ({gradingResult?.grading_engine || "Active"})
                  </Badge>
                ) : (
                  <>
                    <SimulatedBadge title="Checks run locally in simulated mode unless live GitHub/browser media or Gemini grading is active." />
                    <Badge variant={pipelineDone ? "amber" : "default"}>
                      {pipelineDone ? "Verification complete" : "Processing"}
                    </Badge>
                  </>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {PIPELINE_STAGES.map((stage) => {
              const Icon = stage.icon;
              const isComplete =
                pipelineDone || activePipelineStage > stage.id;
              const isActive =
                runningPipeline && activePipelineStage === stage.id;
              return (
                <div
                  key={stage.id}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3.5 transition-colors",
                    isComplete
                      ? "border-emerald-200 bg-emerald-50/50"
                      : isActive
                      ? "border-[#D90368]/40 bg-[#FCE7F3]/40"
                      : "border-[#E5E7EB] bg-gray-50/50 opacity-70"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      isComplete
                        ? "bg-[#059669] text-white"
                        : isActive
                        ? "bg-[#D90368] text-white"
                        : "bg-gray-200 text-[#6B7280]"
                    )}
                  >
                    {isActive ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#111827]">
                        {stage.id}. {stage.title}
                      </p>
                      <span className="text-xs font-medium text-[#6B7280]">
                        {isComplete
                          ? pipelineChecks.find((c) => c.id === stage.id)?.status ??
                            "Verified"
                          : isActive
                          ? "Running..."
                          : "Queued"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#6B7280]">
                      {stage.detail}
                    </p>
                  </div>
                </div>
              );
            })}

            {pipelineDone && gradingResult && (
              <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#111827]">
                      AI Task &amp; Repo Grader Breakdown
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      Engine: <span className="font-mono">{gradingResult.grading_engine}</span> •{" "}
                      Files inspected: {gradingResult.repo_signals.file_count} • Tests:{" "}
                      {gradingResult.repo_signals.test_file_count}
                      {gradingResult.commit_sha ? ` • Commit ${gradingResult.commit_sha.slice(0, 7)}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {gradingResult.prompt_injection_detected && (
                      <Badge variant="rose">Prompt Injection Neutralized</Badge>
                    )}
                    <Badge variant={gradingResult.abstention_flag ? "amber" : "emerald"}>
                      {gradingResult.abstention_flag
                        ? "Step 4 Pending / Abstained"
                        : `Score ${gradingResult.overall_score}/100`}
                    </Badge>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {gradingResult.rubric_breakdown.map((item) => (
                    <div
                      key={item.criterion_id}
                      className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-[#111827]">
                        <span className="truncate">{item.criterion_name}</span>
                        <span className="font-mono text-[#1E3A8A]">
                          {item.score_0_to_5 !== null ? `${item.score_0_to_5}/5` : "Abstained"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#6B7280]">{item.rationale}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pipelineDone && (
              <div className="flex justify-end pt-2">
                <Button asChild size="lg">
                  <Link href="/interview">
                    Proceed to Step 4: Adaptive Video Interview
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
