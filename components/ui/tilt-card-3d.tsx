"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface TiltCard3DProps extends React.HTMLAttributes<HTMLDivElement> {
  maxTilt?: number;
  liftPx?: number;
  glowColor?: "magenta" | "indigo" | "emerald";
}

const DEFAULT_TRANSFORM =
  "perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0,0,0)";

export function TiltCard3D({
  children,
  className,
  maxTilt = 5,
  liftPx = 4,
  glowColor = "magenta",
  ...props
}: TiltCard3DProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const rimRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const glowRgb =
    glowColor === "indigo"
      ? "30, 58, 138"
      : glowColor === "emerald"
      ? "5, 150, 105"
      : "217, 3, 104";

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const rx = (0.5 - py) * (maxTilt * 2);
      const ry = (px - 0.5) * (maxTilt * 2);
      el.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, -${liftPx}px, 0)`;
      el.style.boxShadow = `0 20px 40px -16px rgba(15, 23, 42, 0.14), 0 8px 20px -10px rgba(${glowRgb}, 0.18)`;
      if (glareRef.current) {
        glareRef.current.style.opacity = "0.22";
        glareRef.current.style.background = `radial-gradient(280px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(${glowRgb}, 0.22), transparent 68%)`;
      }
      if (rimRef.current) {
        rimRef.current.style.opacity = "1";
      }
    });
  };

  const handleLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const el = ref.current;
    if (el) {
      el.style.transform = DEFAULT_TRANSFORM;
      el.style.boxShadow = "";
    }
    if (glareRef.current) glareRef.current.style.opacity = "0";
    if (rimRef.current) rimRef.current.style.opacity = "0";
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ transform: DEFAULT_TRANSFORM }}
      className={cn(
        "relative rounded-2xl will-change-transform transition-[transform,box-shadow] duration-200 ease-out",
        className
      )}
      {...props}
    >
      {/* Dynamic specular glare (updated via rAF without React re-renders) */}
      <div
        ref={glareRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-2xl opacity-0 transition-opacity duration-200"
      />
      {/* Subtle rim highlight */}
      <div
        ref={rimRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-2xl opacity-0 transition-opacity duration-200"
        style={{
          boxShadow: `inset 0 0 0 1px rgba(${glowRgb}, 0.26)`,
        }}
      />
      {children}
    </div>
  );
}
