"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck } from "lucide-react";

export interface SaveButtonProps {
  videoId: string;
  initialSaved: boolean;
  isSignedIn: boolean;
  buttonClassName?: string;
}

export default function SaveButton({
  videoId,
  initialSaved,
  isSignedIn,
  buttonClassName,
}: SaveButtonProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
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

    const prevSaved = saved;
    const nextSaved = !prevSaved;

    setSaved(nextSaved);
    setPending(true);
    setErrorState(null);

    try {
      const response = await fetch(`/api/videos/${videoId}/save`, {
        method: nextSaved ? "POST" : "DELETE",
      });

      const payload = (await response.json().catch(() => ({}))) as {
        saved?: boolean;
        error?: string;
        onboardingUrl?: string;
      };

      if (!response.ok || typeof payload.saved !== "boolean") {
        setSaved(prevSaved);
        setErrorState({
          message: payload.error ?? "Could not update Watch later. Try again.",
          onboardingUrl: payload.onboardingUrl,
        });
        setPending(false);
        return;
      }

      setSaved(payload.saved);
      setPending(false);
    } catch {
      setSaved(prevSaved);
      setErrorState({ message: "Network error while saving video." });
      setPending(false);
    }
  }

  return (
    <div className="flex shrink-0 flex-col items-start gap-1.5">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        aria-pressed={isSignedIn ? saved : undefined}
        aria-label={saved ? "Remove from Watch later" : "Save to Watch later"}
        className={`inline-flex h-10 min-h-10 shrink-0 snap-start items-center gap-2 rounded-pill border px-4 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
          saved
            ? "border-veyro-coral/60 bg-veyro-coral/15 text-veyro-coral hover:bg-veyro-coral/20"
            : "border-white/10 bg-veyro-surface text-white hover:border-white/20 hover:bg-veyro-surface-alt"
        } ${buttonClassName ?? ""}`}
      >
        {saved ? (
          <BookmarkCheck size={15} className="text-veyro-coral" aria-hidden="true" />
        ) : (
          <Bookmark size={15} aria-hidden="true" />
        )}
        <span>{saved ? "Saved" : "Save"}</span>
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
