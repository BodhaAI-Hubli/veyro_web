"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Flag, MessageSquare, Trash2 } from "lucide-react";
import { Avatar, Button, EmptyState, TimeAgo } from "@/components/ui";
import ReportModal from "@/components/watch/ReportModal";
import type {
  CreatorStudioCommentItem,
  CreatorStudioVideoOption,
} from "@/features/comments/service";

interface StudioCommentsListProps {
  initialComments: CreatorStudioCommentItem[];
  videos: CreatorStudioVideoOption[];
  activeVideoId: string | null;
  page: number;
  hasMore: boolean;
}

function buildCommentsHref(videoId: string | null, page: number): string {
  const params = new URLSearchParams();
  if (videoId) params.set("video", videoId);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/studio/comments?${qs}` : "/studio/comments";
}

export default function StudioCommentsList({
  initialComments,
  videos,
  activeVideoId,
  page,
  hasMore,
}: StudioCommentsListProps) {
  const router = useRouter();
  const [comments, setComments] = useState(initialComments);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(commentId: string) {
    setDeletingId(commentId);
    setError(null);

    try {
      const res = await fetch(`/api/comments/${commentId}`, {
        method: "DELETE",
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error || "Could not delete comment.");
        return;
      }
      setComments((prev) => prev.filter((item) => item.id !== commentId));
      router.refresh();
    } catch {
      setError("Network error while deleting comment.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          aria-label="Filter comments by video"
          value={activeVideoId ?? ""}
          onChange={(e) => {
            const next = e.target.value || null;
            router.push(buildCommentsHref(next, 1));
          }}
          className="h-10 max-w-full rounded-control border border-slate-700 bg-veyro-surface px-3 text-xs text-white outline-none focus:border-veyro-coral sm:max-w-sm"
        >
          <option value="">All videos</option>
          {videos.map((v) => (
            <option key={v.id} value={v.id}>
              {v.title}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-control border border-veyro-coral/40 bg-veyro-coral/10 px-3 py-2 text-xs text-veyro-coral"
        >
          {error}
        </p>
      )}

      {comments.length === 0 ? (
        <EmptyState
          title="No comments found"
          message={
            activeVideoId
              ? "There are no comments on this video yet."
              : "Comments left on your videos will appear here for moderation."
          }
          icon={<MessageSquare className="h-6 w-6 text-veyro-muted" />}
        />
      ) : (
        <div className="divide-y divide-slate-800 rounded-card border border-slate-800 bg-veyro-surface">
          {comments.map((comment) => (
            <article key={comment.id} className="space-y-3 p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <Avatar
                  src={comment.author.avatar_url}
                  alt={comment.author.channel_name}
                  name={comment.author.channel_name}
                  size="sm"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-semibold text-white">
                      {comment.author.channel_name}
                    </span>
                    <span className="text-veyro-muted">
                      <TimeAgo dateTime={comment.createdAt} />
                    </span>
                    {!comment.commentsEnabled && (
                      <span className="rounded-pill border border-veyro-gold/30 bg-veyro-gold/10 px-2 py-0.5 text-[10px] font-medium text-veyro-gold">
                        Comments off
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-line break-words text-sm leading-6 text-veyro-secondary">
                    {comment.body}
                  </p>
                  <p className="text-xs text-veyro-muted">
                    On{" "}
                    <Link
                      href={`/watch/${comment.videoId}`}
                      className="font-medium text-white hover:text-veyro-coral hover:underline"
                    >
                      {comment.videoTitle}
                    </Link>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-12">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={deletingId === comment.id}
                  onClick={() => handleDelete(comment.id)}
                  className="text-veyro-coral hover:border-veyro-coral/50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {deletingId === comment.id ? "Deleting..." : "Delete"}
                  </span>
                </Button>

                {!comment.isOwnComment && comment.commentsEnabled && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setReportTargetId(comment.id)}
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Report</span>
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {(page > 1 || hasMore) && (
        <div className="flex items-center justify-center gap-3 pt-2">
          {page > 1 && (
            <Link
              href={buildCommentsHref(activeVideoId, page - 1)}
              className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white hover:border-white/25"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              <span>Previous</span>
            </Link>
          )}
          <span className="text-xs text-veyro-muted">Page {page}</span>
          {hasMore && (
            <Link
              href={buildCommentsHref(activeVideoId, page + 1)}
              className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white hover:border-white/25"
            >
              <span>Next</span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      <ReportModal
        open={Boolean(reportTargetId)}
        onClose={() => setReportTargetId(null)}
        targetType="comment"
        targetId={reportTargetId ?? ""}
      />
    </div>
  );
}
