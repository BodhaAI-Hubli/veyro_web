"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, MoreVertical, Share2, UserRound } from "lucide-react";

type Props = {
  videoHref: string;
  videoTitle: string;
  channelHref: string | null;
  channelName: string;
};

export default function VideoCardMenu({
  videoHref,
  videoTitle,
  channelHref,
  channelName,
}: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (
        target instanceof Node &&
        containerRef.current &&
        !containerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleCopyLink() {
    try {
      const url = new URL(videoHref, window.location.origin).toString();
      await navigator.clipboard?.writeText(url);
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 900);
    } catch {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={`More actions for ${videoTitle}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-8 w-8 items-center justify-center rounded-pill text-veyro-muted transition hover:bg-veyro-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
      >
        <MoreVertical size={16} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={`Actions for ${videoTitle}`}
          className="absolute right-0 top-9 z-30 w-44 rounded-control border border-white/10 bg-veyro-surface py-1.5 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleCopyLink}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-veyro-secondary transition hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            {copied ? (
              <Check size={14} className="shrink-0 text-veyro-gold" aria-hidden="true" />
            ) : (
              <Share2 size={14} className="shrink-0 text-veyro-muted" aria-hidden="true" />
            )}
            <span>{copied ? "Link copied" : "Copy link"}</span>
          </button>

          {channelHref && (
            <Link
              href={channelHref}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-veyro-secondary transition hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <UserRound size={14} className="shrink-0 text-veyro-muted" aria-hidden="true" />
              <span className="truncate">Visit {channelName}</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
