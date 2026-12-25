"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PauseCircle, PlayCircle, Trash2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";

export default function HistoryControlsBar({
  initialPaused,
  hasItems,
}: {
  initialPaused: boolean;
  hasItems: boolean;
}) {
  const router = useRouter();
  const [paused, setPaused] = useState(initialPaused);
  const [pausePending, setPausePending] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearPending, setClearPending] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    onboardingUrl?: string;
  } | null>(null);

  async function handleTogglePause() {
    if (pausePending) return;
    const prevPaused = paused;
    const nextPaused = !prevPaused;
    setPaused(nextPaused);
    setPausePending(true);
    setErrorState(null);

    try {
      const response = await fetch("/api/history/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paused: nextPaused }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        paused?: boolean;
        error?: string;
        onboardingUrl?: string;
      };

      if (!response.ok || typeof payload.paused !== "boolean") {
        setPaused(prevPaused);
        setErrorState({
          message: payload.error ?? "Could not update pause setting.",
          onboardingUrl: payload.onboardingUrl,
        });
        setPausePending(false);
        return;
      }

      setPaused(payload.paused);
      setPausePending(false);
      router.refresh();
    } catch {
      setPaused(prevPaused);
      setErrorState({ message: "Network error while updating pause setting." });
      setPausePending(false);
    }
  }

  async function handleClearAll() {
    if (clearPending) return;
    setClearPending(true);
    setErrorState(null);

    try {
      const response = await fetch("/api/history", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearAll: true }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        onboardingUrl?: string;
      };

      if (!response.ok) {
        setErrorState({
          message: payload.error ?? "Could not clear watch history.",
          onboardingUrl: payload.onboardingUrl,
        });
        setClearPending(false);
        setClearModalOpen(false);
        return;
      }

      setClearPending(false);
      setClearModalOpen(false);
      router.refresh();
    } catch {
      setErrorState({ message: "Network error while clearing watch history." });
      setClearPending(false);
      setClearModalOpen(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-white/[0.08] bg-veyro-surface p-4">
        <div className="flex items-center gap-3">
          {paused ? (
            <PauseCircle
              size={20}
              className="shrink-0 text-veyro-gold"
              aria-hidden="true"
            />
          ) : (
            <PlayCircle
              size={20}
              className="shrink-0 text-veyro-coral"
              aria-hidden="true"
            />
          )}
          <div>
            <p className="text-sm font-semibold text-white">
              {paused ? "Watch history is paused" : "Recording watch history"}
            </p>
            <p className="text-xs text-veyro-muted">
              {paused
                ? "New videos you watch will not be saved until you resume."
                : "Saves your latest 200 watched videos and resume progress."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={paused}
            aria-label="Pause watch history"
            disabled={pausePending}
            onClick={handleTogglePause}
            className="inline-flex min-h-10 items-center gap-2.5 rounded-pill border border-white/10 bg-veyro-bg px-3.5 text-xs font-semibold text-white transition hover:border-white/25 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <span>{paused ? "Resume history" : "Pause history"}</span>
            <span
              aria-hidden="true"
              className={`relative h-5 w-9 rounded-pill transition ${
                paused ? "bg-veyro-gold" : "bg-slate-600"
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-pill bg-white transition-all ${
                  paused ? "left-4" : "left-0.5"
                }`}
              />
            </span>
          </button>

          {hasItems && (
            <button
              type="button"
              onClick={() => setClearModalOpen(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-veyro-coral/35 bg-veyro-coral/10 px-4 text-xs font-semibold text-veyro-coral transition hover:bg-veyro-coral/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Clear all history</span>
            </button>
          )}
        </div>
      </div>

      {errorState && (
        <p role="alert" className="text-xs text-veyro-coral">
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

      <Modal
        open={clearModalOpen}
        onClose={() => !clearPending && setClearModalOpen(false)}
        title="Clear all watch history?"
        description="This removes every watched video and resume timestamp from your VEYRO account."
      >
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={clearPending}
            onClick={() => setClearModalOpen(false)}
            className="min-h-10"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={clearPending}
            onClick={handleClearAll}
            className="min-h-10"
          >
            {clearPending ? "Clearing..." : "Clear all"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
