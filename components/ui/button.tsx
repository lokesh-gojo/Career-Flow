import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D90368]/40 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#D90368] text-white shadow-sm hover:bg-[#b80257]",
        indigo:
          "bg-[#1E3A8A] text-white shadow-sm hover:bg-[#172e6e]",
        emerald:
          "bg-[#059669] text-white shadow-sm hover:bg-[#047857]",
        amber:
          "bg-[#D97706] text-white shadow-sm hover:bg-[#b45309]",
        destructive:
          "bg-[#DC2626] text-white shadow-sm hover:bg-[#b91c1c]",
        outline:
          "border border-[#E5E7EB] bg-white text-[#111827] hover:bg-gray-50",
        ghost:
          "text-[#6B7280] hover:bg-gray-100 hover:text-[#111827]",
        blush:
          "bg-[#FCE7F3] text-[#D90368] hover:bg-[#fbcfe8]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
