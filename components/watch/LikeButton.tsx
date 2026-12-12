"use client";

import { useState } from "react";
import Link from "next/link";
import { ThumbsUp } from "lucide-react";
import { formatCompactCount } from "@/features/videos";

interface LikeButtonProps {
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
  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(Math.max(0, initialLikeCount));
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showSignInHint, setShowSignInHint] = useState(false);

  async function handleToggleLike() {
    if (!isSignedIn) {
      setShowSignInHint((prev) => !prev);
      return;
    }

    if (pending) return;

    const prevLiked = liked;
    const prevCount = likeCount;
    const optimisticLiked = !prevLiked;
    const optimisticCount = Math.max(0, prevCount + (optimisticLiked ? 1 : -1));

    setLiked(optimisticLiked);
    setLikeCount(optimisticCount);
    setPending(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/videos/${videoId}/like`, {
        method: "POST",
      });

      const payload = (await response.json().catch(() => ({}))) as {
        liked?: boolean;
        likeCount?: number;
        error?: string;
      };

      if (!response.ok || typeof payload.liked !== "boolean") {
        setLiked(prevLiked);
        setLikeCount(prevCount);
        setErrorMessage(payload.error ?? "Could not update like. Try again.");
        setPending(false);
        return;
      }

      setLiked(payload.liked);
      if (typeof payload.likeCount === "number") {
        setLikeCount(Math.max(0, payload.likeCount));
      }
      setPending(false);
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
      setErrorMessage("Network error while updating like.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={handleToggleLike}
        disabled={pending}
        aria-pressed={isSignedIn ? liked : undefined}
        aria-label={liked ? "Unlike video" : "Like video"}
        className={`inline-flex h-9 items-center gap-2 rounded-pill border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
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

      {errorMessage && (
        <p role="alert" className="text-[11px] text-veyro-coral">
          {errorMessage}
        </p>
      )}

      {showSignInHint && !isSignedIn && (
        <p className="text-[11px] text-veyro-muted">
          <Link href="/sign-in" className="text-veyro-coral hover:underline">
            Sign in
          </Link>{" "}
          to like this video.
        </p>
      )}
    </div>
  );
}
