"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  FileText,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Video,
} from "lucide-react";
import type { StepStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StageLayer {
  num: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  detail: string;
  metric: string;
  href: string;
  status: StepStatus;
  icon: React.ComponentType<{ className?: string }>;
}

const DEFAULT_TILT = { rx: 9, ry: -11 };

export function EvidencePrism3D({
  statuses,
  completedCount,
}: {
  statuses: { s1: StepStatus; s2: StepStatus; s3: StepStatus; s4: StepStatus };
  completedCount: number;
}) {
  const [focusedLayer, setFocusedLayer] = useState<number>(
    completedCount < 4 ? completedCount + 1 : 4
  );
  const stageRef = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const layers: StageLayer[] = [
    {
      num: 1,
      title: "Intake & Consent",
      subtitle: "EU AI Act Art. 50 + DPDP 2023",
      detail: "Native application with transparent AI disclosure & isolated session.",
      metric: "2 mins",
      href: "/apply",
      status: statuses.s1,
      icon: FileText,
    },
    {
      num: 2,
      title: "Task & Fair Rubric",
      subtitle: "ESCO Skills + 0–5 Weights",
      detail: "4 live tracks with normalized EU ESCO taxonomy & 100%-weight rubric.",
      metric: "4 Tracks",
      href: "/task",
      status: statuses.s2,
      icon: Code2,
    },
    {
      num: 3,
      title: "Repo & 60s STAR Brief",
      subtitle: "GitHub SHA + Walkthrough",
      detail: "Commit-verified code grader + frame-sampled walkthrough monitor.",
      metric: "20/60/20",
      href: "/submit",
      status: statuses.s3,
      icon: UploadCloud,
    },
    {
      num: 4,
      title: "Adaptive Probing",
      subtitle: "3-Turn Ownership Check",
      detail: "Gemini tailors follow-up questions to your own repo & walkthrough.",
      metric: "Text Mode",
      href: "/interview",
      status: statuses.s4,
      icon: Video,
    },
  ];

  const activeLayer =
    layers.find((l) => l.num === focusedLayer) ?? layers[0];

  const applyTilt = (rx: number, ry: number, gx?: number, gy?: number, active = false) => {
    if (stageRef.current) {
      stageRef.current.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = active ? "1" : "0.35";
      if (gx !== undefined && gy !== undefined) {
        glareRef.current.style.background = `radial-gradient(360px circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(96, 165, 250, 0.22), transparent 65%)`;
      }
    }
  };

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      applyTilt(
        (0.5 - py) * 16 + 5,
        (px - 0.5) * 20 - 6,
        px * 100,
        py * 100,
        true
      );
    });
  };

  const handleLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    applyTilt(DEFAULT_TILT.rx, DEFAULT_TILT.ry, 50, 30, false);
  };

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className="perspective-stage spatial-shadow relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#1E3A8A] p-5 text-white sm:p-6"
    >
      {/* Dynamic cursor light reflection (rAF DOM update, zero re-renders) */}
      <div
        ref={glareRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: 0.35,
          background:
            "radial-gradient(360px circle at 50% 30%, rgba(96, 165, 250, 0.22), transparent 65%)",
        }}
      />

      {/* Ambient spatial glow orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#1E3A8A]/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl"
      />

      {/* 3D Perspective Holographic Floor Grid */}
      <div
        aria-hidden="true"
        className="holo-floor pointer-events-none absolute -bottom-24 left-0 right-0 h-56 opacity-45 [mask-image:linear-gradient(to_top,black,transparent)]"
      />

      {/* Dual Counter-Rotating 3D Orbital Halos */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -ml-40 -mt-40 h-80 w-80 rounded-full border border-dashed border-[#60A5FA]/25 animate-orbit-slow"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -ml-28 -mt-28 h-56 w-56 rounded-full border border-blue-300/20 animate-orbit-reverse"
      />

      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-xl bg-white shadow-[0_6px_16px_-4px_rgba(96,165,250,0.45)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.jpg"
              alt="CareerFlow AI"
              className="h-full w-full object-cover scale-125"
            />
          </div>
          <div>
            <p className="text-xs font-bold tracking-tight text-white">
              3D Proof-of-Work Stack
            </p>
            <p className="text-[10px] text-blue-200/80">
              Move cursor to tilt • Click any layer
            </p>
          </div>
        </div>
        <span className="tabular-nums-data inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
          <ShieldCheck className="h-3 w-3" />
          {completedCount}/4 Verified
        </span>
      </div>

      {/* Interactive 3D Isometric Stacked Layers */}
      <div
        ref={stageRef}
        className="preserve-3d relative z-10 mt-5 space-y-2.5 transition-all duration-300 ease-out"
        style={{
          transform: `rotateX(${DEFAULT_TILT.rx}deg) rotateY(${DEFAULT_TILT.ry}deg)`,
        }}
      >
        {layers.map((layer, index) => {
          const Icon = layer.icon;
          const isCompleted = layer.status === "completed";
          const isActive = layer.status === "active";
          const isFocused = focusedLayer === layer.num;
          const zLift = isFocused ? 26 : 6 + index * 4;

          return (
            <Link
              key={layer.num}
              href={layer.href}
              onMouseEnter={() => setFocusedLayer(layer.num)}
              onFocus={() => setFocusedLayer(layer.num)}
              style={{
                transform: `translateZ(${zLift}px) scale(${isFocused ? 1.02 : 1})`,
              }}
              className={cn(
                "group flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 backdrop-blur-sm transition-all duration-200",
                isFocused
                  ? "border-[#60A5FA]/80 bg-white/16 shadow-[0_12px_28px_-6px_rgba(30, 58, 138,0.42)]"
                  : isCompleted
                  ? "border-emerald-400/40 bg-emerald-500/12"
                  : isActive
                  ? "border-white/25 bg-white/10"
                  : "border-white/12 bg-white/6 opacity-85 hover:opacity-100"
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold shadow-xs",
                    isCompleted
                      ? "bg-emerald-500 text-white"
                      : isActive
                      ? "bg-[#1E3A8A] text-white"
                      : "bg-white/12 text-slate-100"
                  )}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">
                    {layer.num}. {layer.title}
                  </p>
                  <p className="truncate text-[10px] text-slate-300">
                    {layer.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-md bg-black/30 px-2 py-0.5 font-mono text-[10px] text-slate-200">
                  {layer.metric}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Live Focused Layer Inspector */}
      <div className="relative z-10 mt-4 flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-black/25 px-3.5 py-2.5 backdrop-blur-sm">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#60A5FA]">
            Layer {activeLayer.num} Preview • {completedCount}/4 Verified
          </p>
          <p className="mt-0.5 truncate text-[11px] text-slate-200">
            {activeLayer.detail}
          </p>
        </div>
        <Link
          href={activeLayer.href}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1E3A8A] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#0F2A6B]"
        >
          Open
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {/* Bottom Trust Strip */}
      <div className="relative z-10 mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[10px] text-slate-300">
        <span className="inline-flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-[#60A5FA]" />
          STAR Weight: 60% Personal Action
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-emerald-300">
          <ShieldCheck className="h-3 w-3" />
          Zero Biometric / Emotion AI
        </span>
      </div>
    </div>
  );
}
