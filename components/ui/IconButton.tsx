import type { ButtonHTMLAttributes, ReactNode } from "react";

export type IconButtonVariant = "ghost" | "surface" | "accent" | "subtle";
export type IconButtonSize = "sm" | "md" | "lg";

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  "aria-label": string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<IconButtonVariant, string> = {
  ghost: "text-slate-300 hover:bg-slate-800 hover:text-white",
  surface: "bg-veyro-surface text-slate-200 hover:bg-slate-700 hover:text-white",
  accent: "bg-veyro-coral text-white hover:brightness-110",
  subtle: "text-veyro-muted hover:bg-white/[0.07] hover:text-white",
};

const SIZE_CLASSES: Record<IconButtonSize, string> = {
  sm: "h-9 w-9",
  md: "h-10 w-10",
  lg: "h-11 w-11",
};

/** Accessible icon-only button requiring an explicit `aria-label`. */
export default function IconButton({
  variant = "ghost",
  size = "md",
  type = "button",
  className = "",
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-pill transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
