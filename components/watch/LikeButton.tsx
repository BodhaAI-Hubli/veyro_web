"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThumbsUp } from "lucide-react";
import { formatCompactCount, type VideoReactionValue } from "@/features/videos";

export interface LikeButtonProps {
  videoId: string;
  initialLiked: boolean;
  initialLikeCount: number;
  isSignedIn: boolean;
  /** Optional controlled state when paired with DislikeButton in WatchPlaybackShell. */
  controlledReaction?: VideoReactionValue;
  controlledLikeCount?: number;
  onReactionChange?: (state: {
    reaction: VideoReactionValue;
    likeCount: number;
  }) => void;
  onLikeStateChange?: (state: { liked: boolean; likeCount: number }) => void;
  buttonClassName?: string;
}

export default function LikeButton({
  videoId,
  initialLiked,
  initialLikeCount,
  isSignedIn,
  controlledReaction,
  controlledLikeCount,
  onReactionChange,
  onLikeStateChange,
  buttonClassName,
}: LikeButtonProps) {
  const router = useRouter();
  const [internalLiked, setInternalLiked] = useState(initialLiked);
  const [internalCount, setInternalCount] = useState(
    Math.max(0, Math.floor(initialLikeCount)),
  );
  const [pending, setPending] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    onboardingUrl?: string;
  } | null>(null);

  const isControlled = controlledReaction !== undefined;
  const liked = isControlled ? controlledReaction === 1 : internalLiked;
  const likeCount =
    typeof controlledLikeCount === "number"
      ? Math.max(0, Math.floor(controlledLikeCount))
      : internalCount;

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

    const prevReaction: VideoReactionValue = isControlled
      ? controlledReaction
      : internalLiked
        ? 1
        : 0;
    const prevCount = likeCount;
    const nextReaction: VideoReactionValue = prevReaction === 1 ? 0 : 1;
    const optimisticCount = Math.max(
      0,
      prevCount + (nextReaction === 1 ? 1 : -1),
    );

    if (!isControlled) {
      setInternalLiked(nextReaction === 1);
      setInternalCount(optimisticCount);
    }
    onReactionChange?.({ reaction: nextReaction, likeCount: optimisticCount });
    onLikeStateChange?.({
      liked: nextReaction === 1,
      likeCount: optimisticCount,
    });
    setPending(true);
    setErrorState(null);

    try {
      const response = await fetch(`/api/videos/${videoId}/reaction`, {
        method: nextReaction === 1 ? "POST" : "DELETE",
        headers:
          nextReaction === 1
            ? { "Content-Type": "application/json" }
            : undefined,
        body: nextReaction === 1 ? JSON.stringify({ value: 1 }) : undefined,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        reaction?: VideoReactionValue;
        likeCount?: number;
        error?: string;
        onboardingUrl?: string;
      };

      if (!response.ok || typeof payload.reaction !== "number") {
        if (!isControlled) {
          setInternalLiked(prevReaction === 1);
          setInternalCount(prevCount);
        }
        onReactionChange?.({ reaction: prevReaction, likeCount: prevCount });
        onLikeStateChange?.({
          liked: prevReaction === 1,
          likeCount: prevCount,
        });
        setErrorState({
          message: payload.error ?? "Could not update like. Try again.",
          onboardingUrl: payload.onboardingUrl,
        });
        setPending(false);
        return;
      }

      const syncedCount =
        typeof payload.likeCount === "number"
          ? Math.max(0, Math.floor(payload.likeCount))
          : optimisticCount;
      if (!isControlled) {
        setInternalLiked(payload.reaction === 1);
        setInternalCount(syncedCount);
      }
      onReactionChange?.({
        reaction: payload.reaction,
        likeCount: syncedCount,
      });
      onLikeStateChange?.({
        liked: payload.reaction === 1,
        likeCount: syncedCount,
      });
      setPending(false);
    } catch {
      if (!isControlled) {
        setInternalLiked(prevReaction === 1);
        setInternalCount(prevCount);
      }
      onReactionChange?.({ reaction: prevReaction, likeCount: prevCount });
      onLikeStateChange?.({
        liked: prevReaction === 1,
        likeCount: prevCount,
      });
      setErrorState({ message: "Network error while updating like." });
      setPending(false);
    }
  }

  return (
    <div className="flex shrink-0 flex-col items-start gap-1.5">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        aria-pressed={isSignedIn ? liked : undefined}
        aria-label={liked ? "Unlike video" : "Like video"}
        className={`inline-flex h-10 min-h-10 shrink-0 snap-start items-center gap-2 rounded-pill border px-4 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
          liked
            ? "border-veyro-coral/60 bg-veyro-coral/15 text-veyro-coral hover:bg-veyro-coral/20"
            : "border-white/10 bg-veyro-surface text-white hover:border-white/20 hover:bg-veyro-surface-alt"
        } ${buttonClassName ?? ""}`}
      >
        <ThumbsUp
          size={15}
          className={liked ? "fill-veyro-coral text-veyro-coral" : ""}
          aria-hidden="true"
        />
        <span>{formatCompactCount(likeCount)}</span>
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
