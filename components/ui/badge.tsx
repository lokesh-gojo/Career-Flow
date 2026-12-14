import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#FCE7F3] text-[#D90368]",
        neutral: "border-[#E5E7EB] bg-gray-50 text-[#6B7280]",
        indigo: "border-blue-200 bg-blue-50 text-[#1E3A8A]",
        emerald: "border-emerald-200 bg-emerald-50 text-[#059669]",
        amber: "border-amber-200 bg-amber-50 text-[#D97706]",
        rose: "border-red-200 bg-red-50 text-[#DC2626]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
