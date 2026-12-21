import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-blue-600 text-white shadow-[0_4px_14px_-4px_rgba(37,99,235,0.55)] hover:bg-blue-700 hover:shadow-[0_6px_18px_-4px_rgba(37,99,235,0.6)] active:scale-[0.99]",
        secondary:
          "bg-emerald-600 text-white shadow-[0_4px_14px_-4px_rgba(22,163,74,0.45)] hover:bg-emerald-700 active:scale-[0.99]",
        outline:
          "border border-slate-300 bg-white text-slate-900 hover:border-slate-400 hover:bg-slate-50",
        ghost:
          "text-slate-700 hover:bg-slate-100 hover:text-slate-950",
        danger:
          "bg-rose-600 text-white hover:bg-rose-700 shadow-sm",
        soft:
          "border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
      },
      size: {
        sm: "h-9 px-4 text-xs",
        md: "h-10 px-5 text-sm",
        lg: "h-12 px-7 text-[15px]",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";
