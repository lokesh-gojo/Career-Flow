"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Code2,
  FileText,
  Layers,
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
  metric: string;
  href: string;
  status: StepStatus;
  icon: React.ComponentType<{ className?: string }>;
}

export function EvidencePrism3D({
  statuses,
  completedCount,
}: {
  statuses: { s1: StepStatus; s2: StepStatus; s3: StepStatus; s4: StepStatus };
  completedCount: number;
}) {
  const [tilt, setTilt] = useState({ rx: 8, ry: -10 });
  const [focusedLayer, setFocusedLayer] = useState<number>(
    completedCount < 4 ? completedCount + 1 : 4
  );

  const layers: StageLayer[] = [
    {
      num: 1,
      title: "Intake & Consent",
      subtitle: "EU AI Act Art. 50 + DPDP 2023",
      metric: "2 mins",
      href: "/apply",
      status: statuses.s1,
      icon: FileText,
    },
    {
      num: 2,
      title: "Task & Fair Rubric",
      subtitle: "ESCO Skills + 0–5 Weights",
      metric: "4 Tracks",
      href: "/task",
      status: statuses.s2,
      icon: Code2,
    },
    {
      num: 3,
      title: "Repo & 60s STAR Brief",
      subtitle: "GitHub SHA + Walkthrough",
      metric: "20 / 60 / 20%",
      href: "/submit",
      status: statuses.s3,
      icon: UploadCloud,
    },
    {
      num: 4,
      title: "Adaptive Probing",
      subtitle: "3-Turn Ownership Check",
      metric: "Text Fallback",
      href: "/interview",
      status: statuses.s4,
      icon: Video,
    },
  ];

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
    setTilt({
      rx: Number(((0.5 - py) * 14 + 4).toFixed(2)),
      ry: Number(((px - 0.5) * 18 - 6).toFixed(2)),
    });
  };

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 8, ry: -10 })}
      className="perspective-stage relative overflow-hidden rounded-3xl border border-[#E2E8F0] bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#1E3A8A] p-5 text-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.35)] sm:p-6"
    >
      {/* Ambient spatial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#D90368]/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl"
      />

      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D90368] text-white shadow-sm">
            <Layers className="h-3.5 w-3.5" />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-tight text-white">
              3D Proof-of-Work Stack
            </p>
            <p className="text-[10px] text-slate-300">
              Click any layer to jump directly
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
        className="preserve-3d relative z-10 mt-5 space-y-2.5 transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {layers.map((layer, index) => {
          const Icon = layer.icon;
          const isCompleted = layer.status === "completed";
          const isActive = layer.status === "active";
          const isFocused = focusedLayer === layer.num;
          const zLift = isFocused ? 18 : 6 + index * 2;

          return (
            <Link
              key={layer.num}
              href={layer.href}
              onMouseEnter={() => setFocusedLayer(layer.num)}
              style={{
                transform: `translateZ(${zLift}px)`,
              }}
              className={cn(
                "group flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-all duration-200",
                isFocused
                  ? "border-[#F472B6]/70 bg-white/14 shadow-[0_10px_25px_-5px_rgba(217,3,104,0.35)]"
                  : isCompleted
                  ? "border-emerald-400/35 bg-emerald-500/10"
                  : isActive
                  ? "border-white/25 bg-white/10"
                  : "border-white/10 bg-white/5 opacity-80 hover:opacity-100"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold",
                    isCompleted
                      ? "bg-emerald-500 text-white"
                      : isActive
                      ? "bg-[#D90368] text-white"
                      : "bg-white/10 text-slate-200"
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

      {/* Bottom Trust Strip */}
      <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[10px] text-slate-300">
        <span className="inline-flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-[#F472B6]" />
          STAR Weight: 60% Personal Action
        </span>
        <span className="font-mono text-emerald-300">
          Zero Biometric / Emotion AI
        </span>
      </div>
    </div>
  );
}
