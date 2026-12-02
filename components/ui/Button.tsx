import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-veyro-coral to-veyro-gold text-white font-semibold hover:brightness-110",
  secondary:
    "border border-slate-700 bg-veyro-surface text-white font-semibold hover:border-veyro-coral hover:bg-slate-700",
  outline:
    "border border-white/10 bg-transparent text-slate-200 font-medium hover:bg-white/[0.06] hover:text-white",
  ghost:
    "bg-transparent text-slate-300 font-medium hover:bg-white/[0.07] hover:text-white",
  danger:
    "bg-rose-500 text-white font-bold hover:bg-rose-400",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-9 rounded-lg px-3 py-1.5 text-xs",
  md: "min-h-10 rounded-control px-4 py-2 text-sm",
  lg: "min-h-12 rounded-control px-6 py-3 text-sm",
};

/** Reusable accessible button primitive with VEYRO theme variants. */
export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  disabled,
  type = "button",
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
