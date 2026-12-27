"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { formatDurationBadge } from "@/features/videos";
import {
  buildWatchShareUrl,
  buildWhatsAppShareUrl,
  shareOrCopyLink,
} from "./watch-player-utils";

interface ShareButtonProps {
  videoId: string;
  title: string;
  path?: string;
  getCurrentTime?: () => number;
  buttonClassName?: string;
}

export default function ShareButton({
  videoId,
  title,
  path,
  getCurrentTime,
  buttonClassName,
}: ShareButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [startAtCurrent, setStartAtCurrent] = useState(false);
  const [capturedSeconds, setCapturedSeconds] = useState(0);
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

  function handleOpenDialog() {
    const rawTime = getCurrentTime ? getCurrentTime() : 0;
    const safeSeconds =
      typeof rawTime === "number" && Number.isFinite(rawTime) && rawTime >= 0
        ? Math.floor(rawTime)
        : 0;
    setCapturedSeconds(safeSeconds);
    setStartAtCurrent(false);
    setDialogOpen(true);
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl = buildWatchShareUrl(origin, videoId, {
    path,
    startAtSeconds: startAtCurrent ? capturedSeconds : null,
  });
  const whatsAppUrl = buildWhatsAppShareUrl(title, shareUrl);
  const formattedTime = formatDurationBadge(capturedSeconds) ?? "0:00";

  async function handleCopyLink() {
    const outcome = await shareOrCopyLink(
      { title, url: shareUrl },
      {
        share: undefined,
      },
    );

    if (outcome.status === "copied") {
      showToast("Link copied to clipboard", true);
    } else {
      showToast("Could not copy link", false);
    }
  }

  async function handleNativeShare() {
    const outcome = await shareOrCopyLink({ title, url: shareUrl });

    if (outcome.status === "copied") {
      showToast("Link copied to clipboard", true);
    } else if (outcome.status === "shared") {
      showToast("Link shared", false);
      setDialogOpen(false);
    } else if (outcome.status === "failed") {
      showToast("Could not share link", false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpenDialog}
        aria-label="Share video"
        aria-haspopup="dialog"
        aria-expanded={dialogOpen}
        className={`inline-flex h-10 min-h-10 shrink-0 snap-start items-center gap-2 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white transition hover:border-white/20 hover:bg-veyro-surface-alt active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${buttonClassName ?? ""}`}
      >
        {justCopied ? (
          <Check size={15} className="text-emerald-400" aria-hidden="true" />
        ) : (
          <Share2 size={15} aria-hidden="true" />
        )}
        <span>{justCopied ? "Copied" : "Share"}</span>
      </button>

      <Modal
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Share video"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-control border border-white/10 bg-veyro-bg p-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Shareable video link"
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 bg-transparent px-1.5 text-xs text-veyro-secondary outline-none"
            />
            <Button
              type="button"
              size="sm"
              onClick={handleCopyLink}
              className="min-h-10 shrink-0 gap-1.5 rounded-pill px-3.5"
            >
              {justCopied ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>{justCopied ? "Copied" : "Copy link"}</span>
            </Button>
          </div>

          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-xs text-veyro-secondary">
            <input
              type="checkbox"
              checked={startAtCurrent}
              onChange={(event) => setStartAtCurrent(event.target.checked)}
              className="h-4 w-4 rounded border-white/20 bg-veyro-bg accent-veyro-coral"
            />
            <span>
              Start at current time ({formattedTime})
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-pill border border-white/10 bg-veyro-bg px-4 text-xs font-semibold text-white transition hover:border-white/25 hover:bg-veyro-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <ExternalLink size={14} aria-hidden="true" />
              <span>Share on WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-pill border border-white/10 bg-veyro-surface-alt px-4 text-xs font-semibold text-white transition hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Share2 size={14} aria-hidden="true" />
              <span>More</span>
            </button>
          </div>
        </div>
      </Modal>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-[80] -translate-x-1/2 rounded-pill border border-white/15 bg-veyro-surface px-4 py-2 text-xs font-medium text-white shadow-xl lg:bottom-6"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}
