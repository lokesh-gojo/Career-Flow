"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export function CountdownBadge({
  deadlineIso,
  compact = false,
  className,
}: {
  deadlineIso: string;
  compact?: boolean;
  className?: string;
}) {
  const [label, setLabel] = useState<string>("Calculating...");
  const [expired, setExpired] = useState<boolean>(false);

  useEffect(() => {
    const update = () => {
      const target = new Date(deadlineIso).getTime();
      const diff = target - Date.now();
      if (diff <= 0) {
        setExpired(true);
        setLabel("Deadline Passed");
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      setExpired(false);
      setLabel(
        compact
          ? `${days}d ${hours}h left`
          : `${days}d ${hours}h ${mins}m remaining`
      );
    };
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, [deadlineIso, compact]);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        expired
          ? "border-red-200 bg-red-50 text-[#DC2626]"
          : "border-[#FBCFE8] bg-[#FCE7F3]/70 text-[#D90368]",
        className
      )}
    >
      <Clock className="h-3 w-3" />
      {label}
    </span>
  );
}
