"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, UserPlus } from "lucide-react";
import { formatSubscribers } from "@/features/videos";

export interface SubscribeButtonProps {
  channelId: string;
  initialSubscribed: boolean;
  initialSubscriberCount: number;
  isSignedIn: boolean;
  isOwnChannel: boolean;
  showSubscriberCount?: boolean;
  onSubscriberCountChange?: (subscriberCount: number) => void;
}

export default function SubscribeButton({
  channelId,
  initialSubscribed,
  initialSubscriberCount,
  isSignedIn,
  isOwnChannel,
  showSubscriberCount = true,
  onSubscriberCountChange,
}: SubscribeButtonProps) {
  const router = useRouter();
  const [subscribed, setSubscribed] = useState(initialSubscribed);
  const [subscriberCount, setSubscriberCount] = useState(
    Math.max(0, Math.floor(initialSubscriberCount)),
  );
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Creators cannot subscribe to their own channel
  if (isOwnChannel) {
    return null;
  }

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

    const prevSubscribed = subscribed;
    const prevCount = subscriberCount;
    const nextSubscribed = !prevSubscribed;
    const optimisticCount = Math.max(
      0,
      prevCount + (nextSubscribed ? 1 : -1),
    );

    setSubscribed(nextSubscribed);
    setSubscriberCount(optimisticCount);
    onSubscriberCountChange?.(optimisticCount);
    setPending(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/channels/${channelId}/subscribe`, {
        method: nextSubscribed ? "POST" : "DELETE",
      });

      const payload = (await response.json().catch(() => ({}))) as {
        subscribed?: boolean;
        subscriberCount?: number;
        error?: string;
      };

      if (!response.ok || typeof payload.subscribed !== "boolean") {
        setSubscribed(prevSubscribed);
        setSubscriberCount(prevCount);
        onSubscriberCountChange?.(prevCount);
        setErrorMessage(
          payload.error ?? "Could not update subscription. Please try again.",
        );
        setPending(false);
        return;
      }

      setSubscribed(payload.subscribed);
      if (typeof payload.subscriberCount === "number") {
        const synced = Math.max(0, Math.floor(payload.subscriberCount));
        setSubscriberCount(synced);
        onSubscriberCountChange?.(synced);
      }
      setPending(false);
      router.refresh();
    } catch {
      setSubscribed(prevSubscribed);
      setSubscriberCount(prevCount);
      onSubscriberCountChange?.(prevCount);
      setErrorMessage("Network error while updating subscription.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex flex-wrap items-center gap-3">
        {showSubscriberCount && (
          <span className="text-xs font-medium text-veyro-muted">
            {formatSubscribers(subscriberCount)}
          </span>
        )}

        <button
          type="button"
          onClick={handleClick}
          disabled={pending}
          aria-pressed={isSignedIn ? subscribed : undefined}
          className={`inline-flex h-10 min-h-10 shrink-0 items-center gap-2 rounded-pill px-4 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
            subscribed
              ? "border border-white/15 bg-veyro-surface text-white hover:border-white/30 hover:bg-veyro-surface-alt"
              : "bg-veyro-coral text-white hover:brightness-110"
          }`}
        >
          {subscribed ? (
            <>
              <BellRing size={14} aria-hidden="true" />
              <span>Subscribed</span>
            </>
          ) : (
            <>
              <UserPlus size={14} aria-hidden="true" />
              <span>Subscribe</span>
            </>
          )}
        </button>
      </div>

      {errorMessage && (
        <p role="alert" className="text-xs text-veyro-coral">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
