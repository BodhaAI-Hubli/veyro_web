import Image from "next/image";
import { CircleUserRound } from "lucide-react";

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface AvatarProps {
  src?: string | null;
  alt: string;
  name?: string | null;
  size?: AvatarSize;
  ring?: boolean;
  className?: string;
}

const SIZE_MAP: Record<AvatarSize, { box: string; px: number; text: string; icon: number }> = {
  xs: { box: "h-7 w-7", px: 28, text: "text-[10px]", icon: 16 },
  sm: { box: "h-9 w-9", px: 36, text: "text-xs", icon: 18 },
  md: { box: "h-10 w-10", px: 40, text: "text-sm", icon: 20 },
  lg: { box: "h-14 w-14", px: 56, text: "text-lg", icon: 28 },
  xl: { box: "h-16 w-16", px: 64, text: "text-xl", icon: 32 },
};

function getInitials(name?: string | null): string | null {
  if (!name) return null;
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (!parts.length) return null;
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

/** Circular user or channel avatar with optional brand gradient ring and fallback. */
export default function Avatar({
  src,
  alt,
  name,
  size = "md",
  ring = false,
  className = "",
}: AvatarProps) {
  const { box, px, text, icon } = SIZE_MAP[size];
  const initials = getInitials(name);

  const inner = (
    <span
      className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-pill bg-veyro-surface-alt font-bold text-white ${text}`}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          width={px}
          height={px}
          unoptimized
          className="h-full w-full object-cover"
        />
      ) : initials ? (
        <span aria-hidden="true">{initials}</span>
      ) : (
        <CircleUserRound size={icon} className="text-slate-300" aria-hidden="true" />
      )}
    </span>
  );

  if (ring) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-pill bg-gradient-to-br from-veyro-coral to-veyro-gold p-[2px] ${box} ${className}`}
      >
        {inner}
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-pill ${box} ${className}`}
    >
      {inner}
    </span>
  );
}
