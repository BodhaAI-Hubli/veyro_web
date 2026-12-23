"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { shareOrCopyLink } from "./watch-player-utils";

interface ShareButtonProps {
  videoId: string;
  title: string;
  path?: string;
}

export default function ShareButton({ videoId, title, path }: ShareButtonProps) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [justCopied, setJustCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  function showToast(message: string, copied: boolean) {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    setToastMessage(message);
    setJustCopied(copied);
    timerRef.current = setTimeout(() => {
      setToastMessage(null);
      setJustCopied(false);
    }, 2600);
  }

  async function handleShare() {
    const targetPath = path ?? `/watch/${videoId}`;
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${targetPath}`
        : targetPath;

    const outcome = await shareOrCopyLink({
      title,
      url: shareUrl,
    });

    if (outcome.status === "copied") {
      showToast("Link copied to clipboard", true);
    } else if (outcome.status === "shared") {
      showToast("Link shared", false);
    } else if (outcome.status === "failed") {
      showToast("Could not copy link", false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleShare}
        aria-label="Share video"
        className="inline-flex h-10 min-h-10 shrink-0 snap-start items-center gap-2 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white transition hover:border-white/20 hover:bg-veyro-surface-alt active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
      >
        {justCopied ? (
          <Check size={15} className="text-emerald-400" aria-hidden="true" />
        ) : (
          <Share2 size={15} aria-hidden="true" />
        )}
        <span>{justCopied ? "Copied" : "Share"}</span>
      </button>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-pill border border-white/15 bg-veyro-surface px-4 py-2 text-xs font-medium text-white shadow-xl lg:bottom-6"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}
