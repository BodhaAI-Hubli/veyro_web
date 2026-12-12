"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Pencil, Trash2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";

interface StudioVideoActionsProps {
  videoId: string;
  videoTitle: string;
  isWatchable: boolean;
}

export default function StudioVideoActions({
  videoId,
  videoTitle,
  isWatchable,
}: StudioVideoActionsProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleCopyLink() {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const watchUrl = `${origin}/watch/${videoId}`;

    try {
      await navigator.clipboard.writeText(watchUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleConfirmDelete() {
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const response = await fetch(`/api/studio/videos/${videoId}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setDeleteError(
          payload.error ?? "Could not delete this video. Please try again.",
        );
        setIsDeleting(false);
        return;
      }

      setDeleteOpen(false);
      setIsDeleting(false);
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting this video.");
      setIsDeleting(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/studio/videos/${videoId}/edit`}
          className="inline-flex h-8 items-center gap-1.5 rounded-control border border-slate-700 bg-veyro-surface-alt px-3 text-xs font-medium text-white transition hover:border-slate-500"
        >
          <Pencil className="h-3.5 w-3.5" />
          <span>Edit</span>
        </Link>

        {isWatchable && (
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex h-8 items-center gap-1.5 rounded-control border border-slate-700 bg-veyro-bg px-3 text-xs font-medium text-veyro-secondary transition hover:border-slate-500 hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy link</span>
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeleteOpen(true);
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-control border border-veyro-coral/30 bg-veyro-coral/10 px-3 text-xs font-medium text-veyro-coral transition hover:bg-veyro-coral/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete</span>
        </button>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => {
          if (!isDeleting) setDeleteOpen(false);
        }}
        disableClose={isDeleting}
        title="Delete video permanently?"
        description={`"${videoTitle}" will be removed from your channel and search, and its storage space will be freed.`}
      >
        <div className="space-y-4">
          {deleteError && (
            <p className="rounded-control border border-veyro-coral/40 bg-veyro-coral/10 px-3 py-2 text-xs text-veyro-coral">
              {deleteError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting..." : "Delete video"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
