"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flag, Trash2 } from "lucide-react";
import { Avatar, TimeAgo } from "@/components/ui";
import type { VideoComment } from "@/features/comments";
import ReportModal from "./ReportModal";

interface CommentItemProps {
  comment: VideoComment;
  isSignedIn: boolean;
  onDeleted: (commentId: string, nextCount: number) => void;
}

export default function CommentItem({
  comment,
  isSignedIn,
  onDeleted,
}: CommentItemProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const channelHref = comment.author.handle
    ? `/channel/${encodeURIComponent(comment.author.handle)}`
    : null;

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const response = await fetch(`/api/comments/${comment.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        commentCount?: number;
        error?: string;
      };

      if (!response.ok) {
        setDeleteError(payload.error ?? "Could not delete comment.");
        setDeleting(false);
        return;
      }

      onDeleted(
        comment.id,
        typeof payload.commentCount === "number" ? payload.commentCount : 0,
      );
    } catch {
      setDeleteError("Network error while deleting comment.");
      setDeleting(false);
    }
  }

  function handleReportClick() {
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/";
      const safeRelative = currentPath.startsWith("/") ? currentPath : "/";
      router.push(`/sign-in?redirect_url=${encodeURIComponent(safeRelative)}`);
      return;
    }
    setReportOpen(true);
  }

  return (
    <article className="flex gap-3 rounded-card border border-white/[0.06] bg-veyro-surface/60 p-4">
      {channelHref ? (
        <Link
          href={channelHref}
          aria-label={`Visit ${comment.author.channel_name}`}
          className="shrink-0 self-start rounded-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <Avatar
            src={comment.author.avatar_url}
            alt={`${comment.author.channel_name} avatar`}
            name={comment.author.channel_name}
            size="sm"
            ring={!comment.author.avatar_url}
          />
        </Link>
      ) : (
        <div className="shrink-0 self-start">
          <Avatar
            src={comment.author.avatar_url}
            alt={`${comment.author.channel_name} avatar`}
            name={comment.author.channel_name}
            size="sm"
            ring={!comment.author.avatar_url}
          />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
            {channelHref ? (
              <Link
                href={channelHref}
                className="truncate font-semibold text-white hover:text-veyro-gold"
              >
                {comment.author.channel_name}
              </Link>
            ) : (
              <span className="truncate font-semibold text-white">
                {comment.author.channel_name}
              </span>
            )}
            <span className="text-veyro-muted">
              <TimeAgo dateTime={comment.created_at} />
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!comment.isAuthor && (
              <button
                type="button"
                onClick={handleReportClick}
                aria-label="Report comment"
                className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-[11px] font-medium text-veyro-muted transition hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                <Flag size={12} aria-hidden="true" />
                <span>Report</span>
              </button>
            )}

            {comment.canDelete && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                aria-label="Delete comment"
                className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-[11px] font-medium text-veyro-coral transition hover:bg-veyro-coral/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                <Trash2 size={12} aria-hidden="true" />
                <span>{deleting ? "Deleting..." : "Delete"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Plain-text rendering only; never use dangerouslySetInnerHTML or linkify URLs */}
        <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-6 text-slate-200">
          {comment.body}
        </p>

        {deleteError && (
          <p role="alert" className="mt-1.5 text-xs text-veyro-coral">
            {deleteError}
          </p>
        )}
      </div>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="comment"
        targetId={comment.id}
      />
    </article>
  );
}
