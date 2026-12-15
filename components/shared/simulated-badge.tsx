import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Marks evidence that is not produced by a real check yet. Anything a recruiter
 * might act on that is generated or hard-coded must carry this label.
 */
export function SimulatedBadge({
  title = "This value is generated for the demo, not measured. Real checks arrive in Phase 1.",
  className,
}: {
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-amber-400 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800",
        className
      )}
    >
      <FlaskConical className="h-3 w-3" aria-hidden="true" />
      Simulated (demo)
    </span>
  );
}

/** Page-level notice for recruiter screens that still show demo evidence. */
export function DemoDataNotice({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="note"
      className="mb-6 flex flex-wrap items-start gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
    >
      <SimulatedBadge />
      <span className="flex-1">{children}</span>
    </div>
  );
}
