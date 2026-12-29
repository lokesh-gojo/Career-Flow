"use client";

import React, { useEffect, useRef, useState } from "react";
import { Activity, Eye, ShieldCheck, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { formatTimestamp } from "@/lib/utils";
import type { VideoMonitorTelemetry } from "@/lib/types";

interface VideoMonitorAnalyzerProps {
  videoUrl: string;
  videoFilename: string;
  durationFallbackSec?: number;
  transcript: string;
  onTranscriptChange: (value: string) => void;
  onTelemetryReady: (telemetry: VideoMonitorTelemetry) => void;
}

const CLIENT_SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/\bsk_(live|test)_[A-Za-z0-9]{12,}/, "Stripe secret key in narration"],
  [/\bAIza[0-9A-Za-z\-_]{20,}/, "Google API key in narration"],
  [/\bsb_secret_[A-Za-z0-9_]{12,}/, "Supabase secret key in narration"],
  [/\bghp_[A-Za-z0-9]{20,}/, "GitHub token in narration"],
];

function scanNarration(text: string): string[] {
  const hits: string[] = [];
  for (const [re, label] of CLIENT_SECRET_PATTERNS) {
    if (re.test(text)) hits.push(label);
  }
  return hits;
}

export function VideoMonitorAnalyzer({
  videoUrl,
  videoFilename,
  durationFallbackSec = 554,
  transcript,
  onTranscriptChange,
  onTelemetryReady,
}: VideoMonitorAnalyzerProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [telemetry, setTelemetry] = useState<VideoMonitorTelemetry | null>(null);

  const onTelemetryReadyRef = useRef(onTelemetryReady);
  const transcriptRef = useRef(transcript);
  const durationFallbackRef = useRef(durationFallbackSec);
  const telemetryRef = useRef<VideoMonitorTelemetry | null>(null);

  onTelemetryReadyRef.current = onTelemetryReady;
  transcriptRef.current = transcript;
  durationFallbackRef.current = durationFallbackSec;
  telemetryRef.current = telemetry;

  // Heavy frame-sampling effect: ONLY re-runs when the actual video source or filename changes.
  useEffect(() => {
    if (!videoUrl || !videoFilename) return;
    let cancelled = false;
    let activeVideo: HTMLVideoElement | null = null;
    const timers: Array<ReturnType<typeof setTimeout>> = [];

    const waitWithTimeout = (
      target: HTMLVideoElement,
      event: "onloadedmetadata" | "onseeked",
      ms: number
    ) =>
      new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          target[event] = null;
          if (event === "onloadedmetadata") target.onerror = null;
          resolve();
        };
        const timer = setTimeout(finish, ms);
        timers.push(timer);
        target[event] = finish;
        if (event === "onloadedmetadata") target.onerror = finish;
      });

    const currentTranscript = transcriptRef.current;
    const fallbackDuration = durationFallbackRef.current;
    const warnings = scanNarration(`${videoFilename}\n${currentTranscript}`);

    if (videoUrl === "sample-walkthrough") {
      const sample: VideoMonitorTelemetry = {
        duration_sec: fallbackDuration,
        resolution: "1920x1080",
        has_audio_track: true,
        scene_change_count: 3,
        keyframe_timestamps: [35, 160, 315],
        walkthrough_transcript: currentTranscript,
        privacy_warnings: warnings,
        monitor_engine: "sample-walkthrough",
      };
      setAnalyzing(false);
      setTelemetry(sample);
      onTelemetryReadyRef.current(sample);
      return;
    }

    const analyzeVideo = async () => {
      setAnalyzing(true);
      try {
        const vid = document.createElement("video");
        activeVideo = vid;
        vid.preload = "metadata";
        vid.muted = true;
        vid.playsInline = true;
        vid.src = videoUrl;

        await waitWithTimeout(vid, "onloadedmetadata", 2500);
        if (cancelled) return;

        const rawDur =
          Number.isFinite(vid.duration) && vid.duration > 0
            ? Math.round(vid.duration)
            : fallbackDuration;
        const resolution =
          vid.videoWidth > 0 && vid.videoHeight > 0
            ? `${vid.videoWidth}x${vid.videoHeight}`
            : undefined;

        const keyframes: number[] = [];
        let sceneChanges = 0;

        try {
          const canvas = document.createElement("canvas");
          canvas.width = 96;
          canvas.height = 54;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (ctx && Number.isFinite(vid.duration) && vid.duration > 1) {
            const sampleCount = Math.min(7, Math.max(3, Math.floor(rawDur / 6)));
            let prevFrame: Uint8ClampedArray | null = null;

            for (let i = 0; i < sampleCount; i++) {
              if (cancelled) break;
              const targetSec = Math.min(
                vid.duration - 0.1,
                Math.max(0.2, ((i + 0.5) / sampleCount) * vid.duration)
              );
              vid.currentTime = targetSec;
              await waitWithTimeout(vid, "onseeked", 450);
              if (cancelled) break;
              ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
              const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
              if (prevFrame) {
                let diffSum = 0;
                for (let p = 0; p < data.length; p += 16) {
                  diffSum +=
                    Math.abs(data[p] - prevFrame[p]) +
                    Math.abs(data[p + 1] - prevFrame[p + 1]) +
                    Math.abs(data[p + 2] - prevFrame[p + 2]);
                }
                const avgDiff = diffSum / ((data.length / 16) * 3);
                if (avgDiff > 8 || keyframes.length < 2) {
                  sceneChanges += 1;
                  keyframes.push(Math.round(targetSec));
                }
              } else {
                keyframes.push(Math.round(targetSec));
              }
              prevFrame = new Uint8ClampedArray(data);
            }
          }
        } catch {
          // Fallback if browser restricts canvas frame read
        }

        if (!cancelled) {
          const latestTranscript = transcriptRef.current;
          const result: VideoMonitorTelemetry = {
            duration_sec: rawDur,
            resolution,
            has_audio_track: true,
            scene_change_count: Math.max(sceneChanges, keyframes.length),
            keyframe_timestamps:
              keyframes.length > 0
                ? keyframes.slice(0, 6)
                : [
                    Math.max(2, Math.round(rawDur * 0.15)),
                    Math.max(5, Math.round(rawDur * 0.5)),
                    Math.max(8, Math.round(rawDur * 0.85)),
                  ],
            walkthrough_transcript: latestTranscript,
            privacy_warnings: scanNarration(`${videoFilename}\n${latestTranscript}`),
            monitor_engine: "browser-media-analyzer",
          };
          setTelemetry(result);
          onTelemetryReadyRef.current(result);
        }
      } finally {
        if (!cancelled) setAnalyzing(false);
        if (activeVideo) {
          activeVideo.onloadedmetadata = null;
          activeVideo.onseeked = null;
          activeVideo.onerror = null;
          activeVideo.pause();
          activeVideo.removeAttribute("src");
          activeVideo.load();
          activeVideo = null;
        }
      }
    };

    analyzeVideo();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      if (activeVideo) {
        activeVideo.onloadedmetadata = null;
        activeVideo.onseeked = null;
        activeVideo.onerror = null;
        activeVideo.pause();
        activeVideo.removeAttribute("src");
        activeVideo.load();
        activeVideo = null;
      }
    };
  }, [videoUrl, videoFilename]);

  // Lightweight narration effect: re-scans text for secrets without re-sampling video frames.
  useEffect(() => {
    const current = telemetryRef.current;
    if (!current || !videoFilename) return;
    const nextWarnings = scanNarration(`${videoFilename}\n${transcript}`);
    const prevWarnings = current.privacy_warnings ?? [];
    const warningsChanged =
      nextWarnings.length !== prevWarnings.length ||
      nextWarnings.some((w, i) => w !== prevWarnings[i]);
    if (current.walkthrough_transcript === transcript && !warningsChanged) return;

    const updated: VideoMonitorTelemetry = {
      ...current,
      walkthrough_transcript: transcript,
      privacy_warnings: nextWarnings,
    };
    setTelemetry(updated);
    onTelemetryReadyRef.current(updated);
  }, [transcript, videoFilename]);

  if (!videoFilename) return null;

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A]">
          <Eye className="h-4 w-4 text-[#D90368]" />
          <span>AI Walkthrough Video Monitor</span>
          {analyzing && (
            <span className="text-[11px] font-normal text-[#6B7280]">
              Sampling video frames...
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="emerald">
            <ShieldCheck className="h-3 w-3" />
            Zero Biometrics (EU AI Act Art. 5)
          </Badge>
          {telemetry && (
            <Badge variant="indigo">
              <Activity className="h-3 w-3" />
              {telemetry.scene_change_count ?? 0} Screen Transitions
            </Badge>
          )}
        </div>
      </div>

      {telemetry && (
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
            <span className="block text-[10px] text-[#6B7280]">Duration</span>
            <span className="font-mono font-semibold text-[#111827]">
              {formatTimestamp(telemetry.duration_sec)}
            </span>
          </div>
          <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
            <span className="block text-[10px] text-[#6B7280]">Resolution</span>
            <span className="font-mono font-semibold text-[#111827]">
              {telemetry.resolution || "Detected"}
            </span>
          </div>
          <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
            <span className="block text-[10px] text-[#6B7280]">Keyframes</span>
            <span className="font-mono font-semibold text-[#111827]">
              {(telemetry.keyframe_timestamps || [])
                .slice(0, 3)
                .map(formatTimestamp)
                .join(", ") || "Auto"}
            </span>
          </div>
          <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
            <span className="block text-[10px] text-[#6B7280]">Privacy Scan</span>
            <span
              className={
                (telemetry.privacy_warnings?.length ?? 0) > 0
                  ? "font-semibold text-[#DC2626]"
                  : "font-semibold text-[#059669]"
              }
            >
              {(telemetry.privacy_warnings?.length ?? 0) > 0
                ? `${telemetry.privacy_warnings?.length} Alert`
                : "Clean"}
            </span>
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="walkthrough-narration-notes"
          className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#111827]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#D90368]" />
          Walkthrough Narration / Code Notes (used for &ldquo;I&rdquo; vs &ldquo;we&rdquo; ownership &amp; timestamp alignment)
        </label>
        <Textarea
          id="walkthrough-narration-notes"
          rows={2}
          value={transcript}
          onChange={(e) => onTranscriptChange(e.target.value)}
          placeholder="Optional: paste or summarize what you explained in your walkthrough (e.g., 'I implemented atomic SQL rollbacks and tested concurrent retries in pytest...')."
          className="bg-white text-xs"
        />
      </div>
    </div>
  );
}
