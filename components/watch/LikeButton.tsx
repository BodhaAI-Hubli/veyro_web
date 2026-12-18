"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThumbsUp } from "lucide-react";
import { formatCompactCount } from "@/features/videos";

export interface LikeButtonProps {
  videoId: string;
  initialLiked: boolean;
  initialLikeCount: number;
  isSignedIn: boolean;
}

export default function LikeButton({
  videoId,
  initialLiked,
  initialLikeCount,
  isSignedIn,
}: LikeButtonProps) {
  const router = useRouter();
  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(
    Math.max(0, Math.floor(initialLikeCount)),
  );
  const [pending, setPending] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    onboardingUrl?: string;
  } | null>(null);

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

    const prevLiked = liked;
    const prevCount = likeCount;
    const nextLiked = !prevLiked;
    const optimisticCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));

    setLiked(nextLiked);
    setLikeCount(optimisticCount);
    setPending(true);
    setErrorState(null);

    try {
      const response = await fetch(`/api/videos/${videoId}/like`, {
        method: nextLiked ? "POST" : "DELETE",
      });

      const payload = (await response.json().catch(() => ({}))) as {
        liked?: boolean;
        likeCount?: number;
        error?: string;
        onboardingUrl?: string;
      };

      if (!response.ok || typeof payload.liked !== "boolean") {
        setLiked(prevLiked);
        setLikeCount(prevCount);
        setErrorState({
          message: payload.error ?? "Could not update like. Try again.",
          onboardingUrl: payload.onboardingUrl,
        });
        setPending(false);
        return;
      }

      setLiked(payload.liked);
      if (typeof payload.likeCount === "number") {
        setLikeCount(Math.max(0, Math.floor(payload.likeCount)));
      }
      setPending(false);
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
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
        className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-pill border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
          liked
            ? "border-veyro-coral/60 bg-veyro-coral/15 text-veyro-coral"
            : "border-white/10 bg-veyro-surface text-white hover:border-white/20 hover:bg-veyro-surface-alt"
        }`}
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
