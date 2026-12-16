"use client";

import React, { useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface TiltCard3DProps extends React.HTMLAttributes<HTMLDivElement> {
  maxTilt?: number;
  glowColor?: "magenta" | "indigo" | "emerald";
}

export function TiltCard3D({
  children,
  className,
  maxTilt = 4.5,
  glowColor = "magenta",
  ...props
}: TiltCard3DProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState(
    "perspective(1000px) rotateX(0deg) rotateY(0deg) translate3d(0,0,0)"
  );
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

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
    const rx = (0.5 - py) * (maxTilt * 2);
    const ry = (px - 0.5) * (maxTilt * 2);
    setTransform(
      `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, -2px, 0)`
    );
    setGlare({ x: px * 100, y: py * 100, opacity: 0.14 });
  };

  const handleLeave = () => {
    setTransform(
      "perspective(1000px) rotateX(0deg) rotateY(0deg) translate3d(0,0,0)"
    );
    setGlare((prev) => ({ ...prev, opacity: 0 }));
  };

  const glowRgb =
    glowColor === "indigo"
      ? "30, 58, 138"
      : glowColor === "emerald"
      ? "5, 150, 105"
      : "217, 3, 104";

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ transform }}
      className={cn(
        "relative will-change-transform transition-transform duration-200 ease-out",
        className
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-200"
        style={{
          opacity: glare.opacity,
          background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(${glowRgb}, 0.25), transparent 65%)`,
        }}
      />
      {children}
    </div>
  );
}
