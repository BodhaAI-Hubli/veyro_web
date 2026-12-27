"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThumbsDown } from "lucide-react";
import type { VideoReactionValue } from "@/features/videos";

export interface DislikeButtonProps {
  videoId: string;
  isSignedIn: boolean;
  reaction: VideoReactionValue;
  currentLikeCount: number;
  onReactionChange: (state: {
    reaction: VideoReactionValue;
    likeCount: number;
  }) => void;
  buttonClassName?: string;
}

/**
 * Private dislike pill — never displays a dislike count to viewers.
 */
export default function DislikeButton({
  videoId,
  isSignedIn,
  reaction,
  currentLikeCount,
  onReactionChange,
  buttonClassName,
}: DislikeButtonProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    onboardingUrl?: string;
  } | null>(null);

  const disliked = reaction === -1;

  async function handleClick() {
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/";
      const safeRelativePath = currentPath.startsWith("/") ? currentPath : "/";
      router.push(
        `/sign-in?redirect_url=${encodeURIComponent(safeRelativePath)}`,
      );
      return;
    }

    if (pending) return;

    const prevReaction = reaction;
    const prevCount = currentLikeCount;
    const nextReaction: VideoReactionValue = prevReaction === -1 ? 0 : -1;
    const optimisticCount =
      prevReaction === 1 && nextReaction === -1
        ? Math.max(0, prevCount - 1)
        : prevCount;

    onReactionChange({ reaction: nextReaction, likeCount: optimisticCount });
    setPending(true);
    setErrorState(null);

    try {
      const response = await fetch(`/api/videos/${videoId}/reaction`, {
        method: nextReaction === -1 ? "POST" : "DELETE",
        headers:
          nextReaction === -1
            ? { "Content-Type": "application/json" }
            : undefined,
        body: nextReaction === -1 ? JSON.stringify({ value: -1 }) : undefined,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        reaction?: VideoReactionValue;
        likeCount?: number;
        error?: string;
        onboardingUrl?: string;
      };

      if (!response.ok || typeof payload.reaction !== "number") {
        onReactionChange({ reaction: prevReaction, likeCount: prevCount });
        setErrorState({
          message: payload.error ?? "Could not update reaction. Try again.",
          onboardingUrl: payload.onboardingUrl,
        });
        setPending(false);
        return;
      }

      onReactionChange({
        reaction: payload.reaction,
        likeCount:
          typeof payload.likeCount === "number"
            ? Math.max(0, Math.floor(payload.likeCount))
            : optimisticCount,
      });
      setPending(false);
    } catch {
      onReactionChange({ reaction: prevReaction, likeCount: prevCount });
      setErrorState({ message: "Network error while updating reaction." });
      setPending(false);
    }
  }

  return (
    <div className="flex shrink-0 flex-col items-start gap-1.5">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        aria-pressed={isSignedIn ? disliked : undefined}
        aria-label={disliked ? "Remove dislike" : "Dislike video"}
        title={disliked ? "Remove dislike" : "Dislike"}
        className={`inline-flex h-10 min-h-10 shrink-0 snap-start items-center justify-center rounded-pill border px-3.5 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
          disliked
            ? "border-veyro-gold/60 bg-veyro-gold/15 text-veyro-gold hover:bg-veyro-gold/20"
            : "border-white/10 bg-veyro-surface text-white hover:border-white/20 hover:bg-veyro-surface-alt"
        } ${buttonClassName ?? ""}`}
      >
        <ThumbsDown
          size={15}
          className={disliked ? "fill-veyro-gold text-veyro-gold" : ""}
          aria-hidden="true"
        />
      </button>

      {errorState && (
        <p role="alert" className="text-[11px] text-veyro-coral">
          {errorState.message}{" "}
          {errorState.onboardingUrl && (
            <Link
              href={errorState.onboardingUrl}
              className="font-semibold underline hover:text-white"
            >
              Complete onboarding
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
