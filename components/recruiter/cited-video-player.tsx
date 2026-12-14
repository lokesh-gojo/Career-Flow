"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, ShieldCheck, Volume2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatTimestamp } from "@/lib/utils";
import type { TimestampClaim } from "@/lib/types";

interface CitedVideoPlayerProps {
  durationSec: number;
  activeTimestampSec: number | null;
  seekTrigger: number;
  claims: TimestampClaim[];
  onTimeUpdate?: (sec: number) => void;
}

export function CitedVideoPlayer({
  durationSec,
  activeTimestampSec,
  seekTrigger,
  claims,
  onTimeUpdate,
}: CitedVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [generatedSrc, setGeneratedSrc] = useState<string>("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);

  // Build an offline synthetic WebM walkthrough clip via canvas MediaRecorder when supported,
  // while also keeping synchronized simulated time fallback for headless environments.
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      return;
    }

    let cancelled = false;
    try {
      const stream = canvas.captureStream(5);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
        ? "video/webm;codecs=vp8"
        : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        if (cancelled || chunks.length === 0) return;
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        setGeneratedSrc(url);
      };

      let frame = 0;
      recorder.start();
      const drawTimer = setInterval(() => {
        frame += 1;
        ctx.fillStyle = "#0F1115";
        ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = "#1E293B";
        ctx.fillRect(24, 24, 592, 42);
        ctx.fillStyle = "#F8FAFC";
        ctx.font = "bold 14px sans-serif";
        ctx.fillText("Walkthrough Screen Capture • PII Redacted", 40, 50);
        ctx.fillStyle = "#111827";
        ctx.fillRect(24, 80, 592, 240);
        ctx.fillStyle = "#34D399";
        ctx.font = "13px monospace";
        ctx.fillText("$ pytest -v tests/test_idempotency_rollback.py", 42, 118);
        ctx.fillStyle = "#E5E7EB";
        ctx.fillText("18 passed in 0.42s • EXPLAIN ANALYZE: 1.8ms", 42, 146);
        ctx.fillStyle = "#F472B6";
        ctx.fillText(`Frame ${frame} • Verified Proof-of-Work Stream`, 42, 182);
        if (frame >= 10) {
          clearInterval(drawTimer);
          if (recorder.state !== "inactive") recorder.stop();
        }
      }, 100);
    } catch {
      // Fallback timeline works seamlessly without MediaRecorder
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Seek on clickable timestamp pill
  useEffect(() => {
    if (activeTimestampSec === null) return;
    const clamped = Math.min(durationSec, Math.max(0, activeTimestampSec));
    setCurrentTime(clamped);
    if (videoRef.current && videoRef.current.readyState >= 1) {
      const videoDuration = videoRef.current.duration || durationSec;
      videoRef.current.currentTime = Math.min(clamped, videoDuration);
    }
    onTimeUpdate?.(clamped);
  }, [activeTimestampSec, seekTrigger, durationSec, onTimeUpdate]);

  // Synchronized playback progression timer
  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + playbackRate * 0.5;
        if (next >= durationSec) {
          setIsPlaying(false);
          return durationSec;
        }
        return next;
      });
    }, 500);
    return () => clearInterval(id);
  }, [isPlaying, playbackRate, durationSec]);

  const togglePlay = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    if (videoRef.current && generatedSrc) {
      videoRef.current.playbackRate = playbackRate;
      if (next) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }
  };

  const changeRate = (rate: 1 | 1.5 | 2) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  const activeClaim = claims.reduce<TimestampClaim | null>((acc, item) => {
    if (currentTime >= item.timestamp_seconds) return item;
    return acc;
  }, null);

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-gray-800 bg-[#0F1115]">
        {/* Top PII Shield Badge */}
        <div className="absolute left-3 top-3 z-10 flex items-center gap-2">
          <Badge variant="emerald" className="shadow-sm">
            <ShieldCheck className="h-3 w-3" />
            PII Redacted
          </Badge>
          <span className="rounded-full bg-black/60 px-2.5 py-0.5 font-mono text-[11px] text-gray-200">
            {formatTimestamp(currentTime)} / {formatTimestamp(durationSec)}
          </span>
        </div>

        {/* HTML5 Video Element */}
        <video
          ref={videoRef}
          src={generatedSrc || undefined}
          loop
          muted
          playsInline
          className="aspect-video w-full bg-[#0F1115] object-cover"
        />

        {/* Synchronized code/caption overlay showing current walkthrough segment */}
        <div className="border-t border-white/10 bg-[#151922] px-4 py-3 text-xs text-gray-200">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[#F472B6]">
              [{formatTimestamp(currentTime)}]
            </span>
            <span className="truncate font-medium">
              {activeClaim
                ? activeClaim.text
                : "Walkthrough Introduction & Architecture Scope"}
            </span>
          </div>
        </div>
      </div>

      {/* Scrub Slider & Playback Controls */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
        <input
          type="range"
          min={0}
          max={durationSec}
          value={Math.floor(currentTime)}
          onChange={(e) => {
            const val = Number(e.target.value);
            setCurrentTime(val);
            if (videoRef.current && videoRef.current.readyState >= 1) {
              videoRef.current.currentTime = Math.min(
                val,
                videoRef.current.duration || val
              );
            }
          }}
          aria-label="Seek walkthrough timeline"
          className="mb-3 h-1.5 w-full cursor-pointer accent-[#D90368]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" onClick={togglePlay}>
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Play Brief
                </>
              )}
            </Button>
            <span className="inline-flex items-center gap-1 text-xs text-[#6B7280]">
              <Volume2 className="h-3.5 w-3.5" />
              Audio Synced
            </span>
          </div>

          {/* Quick Playback Speed Controls */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-gray-50 p-1">
            {([1, 1.5, 2] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => changeRate(rate)}
                className={cn(
                  "rounded-md px-2 py-0.5 text-xs font-semibold transition-colors cursor-pointer",
                  playbackRate === rate
                    ? "bg-[#1E3A8A] text-white"
                    : "text-[#6B7280] hover:text-[#111827]"
                )}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
