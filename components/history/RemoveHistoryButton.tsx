"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

export default function RemoveHistoryButton({
  videoId,
  videoTitle,
}: {
  videoId: string;
  videoTitle: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRemove() {
    if (pending) return;
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/history", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(payload.error ?? "Could not remove history item.");
        setPending(false);
        return;
      }

      router.refresh();
    } catch {
      setError("Network error while removing item.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleRemove}
        disabled={pending}
        aria-label={`Remove ${videoTitle} from watch history`}
        className="inline-flex min-h-10 items-center gap-1 rounded-control border border-white/10 bg-veyro-surface px-3 text-xs font-medium text-veyro-secondary transition hover:border-veyro-coral/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
      >
        <X size={14} aria-hidden="true" />
        <span>{pending ? "Removing..." : "Remove"}</span>
      </button>
      {error && (
        <p role="alert" className="text-[11px] text-veyro-coral">
          {error}
        </p>
      )}
    </div>
  );
}
