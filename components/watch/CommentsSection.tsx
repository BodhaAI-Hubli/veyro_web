"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { ArrowDownWideNarrow, Lock, MessageSquare } from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import {
  MAX_COMMENT_LENGTH,
  type ListVideoCommentsResult,
  type VideoComment,
} from "@/features/comments";
import { formatCompactCount } from "@/features/videos";
import CommentItem from "./CommentItem";

interface CommentsSectionProps {
  videoId: string;
  initialData: ListVideoCommentsResult;
  isSignedIn: boolean;
}

type CommentSortOption = "newest";

// Future sort slot: add `{ id: "top", label: "Top" }` here once comment likes exist.
const COMMENT_SORT_OPTIONS: ReadonlyArray<{
  id: CommentSortOption;
  label: string;
}> = [{ id: "newest", label: "Newest" }];

export default function CommentsSection({
  videoId,
  initialData,
  isSignedIn,
}: CommentsSectionProps) {
  const router = useRouter();
  const { isLoaded: userLoaded, user } = useUser();
  const [sortBy, setSortBy] = useState<CommentSortOption>("newest");
  const [comments, setComments] = useState<VideoComment[]>(initialData.comments);
  const [totalCount, setTotalCount] = useState(initialData.totalCount);
  const [page, setPage] = useState(initialData.page);
  const [hasMore, setHasMore] = useState(initialData.hasMore);
  const [body, setBody] = useState("");
  const [composerFocused, setComposerFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    onboardingUrl?: string;
  } | null>(null);

  const { commentsEnabled, isVideoOwner } = initialData;

  function handleSignInRedirect() {
    const currentPath =
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search}`
        : "/";
    const safeRelative = currentPath.startsWith("/") ? currentPath : "/";
    router.push(`/sign-in?redirect_url=${encodeURIComponent(safeRelative)}`);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isSignedIn) {
      handleSignInRedirect();
      return;
    }

    if (submitting) return;
    setSubmitting(true);
    setErrorState(null);

    try {
      const response = await fetch(`/api/videos/${videoId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        comment?: VideoComment;
        commentCount?: number;
        error?: string;
        onboardingUrl?: string;
      };

      if (!response.ok || !payload.comment) {
        setErrorState({
          message: payload.error ?? "Could not post comment.",
          onboardingUrl: payload.onboardingUrl,
        });
        setSubmitting(false);
        return;
      }

      setComments((prev) => [payload.comment as VideoComment, ...prev]);
      if (typeof payload.commentCount === "number") {
        setTotalCount(payload.commentCount);
      } else {
        setTotalCount((c) => c + 1);
      }
      setBody("");
      setComposerFocused(false);
      setSubmitting(false);
    } catch {
      setErrorState({ message: "Network error while posting comment." });
      setSubmitting(false);
    }
  }

  async function handleLoadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setErrorState(null);

    const nextPage = page + 1;
    try {
      const response = await fetch(
        `/api/videos/${videoId}/comments?page=${nextPage}&pageSize=20`,
      );
      const payload = (await response.json().catch(() => ({}))) as {
        comments?: VideoComment[];
        hasMore?: boolean;
        totalCount?: number;
      };

      if (!response.ok || !Array.isArray(payload.comments)) {
        setLoadingMore(false);
        return;
      }

      setComments((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const appended = payload.comments!.filter((item) => !seen.has(item.id));
        return [...prev, ...appended];
      });
      setPage(nextPage);
      setHasMore(Boolean(payload.hasMore));
      if (typeof payload.totalCount === "number") {
        setTotalCount(payload.totalCount);
      }
      setLoadingMore(false);
    } catch {
      setLoadingMore(false);
    }
  }

  function handleCommentDeleted(commentId: string, nextCount: number) {
    setComments((prev) => prev.filter((item) => item.id !== commentId));
    setTotalCount(Math.max(0, nextCount));
  }

  if (!commentsEnabled && !isVideoOwner) {
    return (
      <section
        aria-label="Comments"
        className="mt-6 rounded-card border border-white/[0.07] bg-veyro-surface p-5 text-center"
      >
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-pill bg-veyro-bg text-veyro-muted">
          <Lock size={18} aria-hidden="true" />
        </div>
        <p className="mt-2 text-sm font-medium text-veyro-secondary">
          Comments are turned off for this video.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Comments" className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <MessageSquare size={18} className="text-veyro-coral" aria-hidden="true" />
            <span>{formatCompactCount(totalCount)} Comments</span>
          </h2>

          <div
            role="group"
            aria-label="Sort comments"
            className="flex items-center gap-1.5"
          >
            {COMMENT_SORT_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setSortBy(option.id)}
                aria-pressed={sortBy === option.id}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-pill border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                  sortBy === option.id
                    ? "border-white/20 bg-veyro-surface text-white"
                    : "border-transparent bg-transparent text-veyro-muted hover:text-white"
                }`}
              >
                <ArrowDownWideNarrow size={14} aria-hidden="true" />
                <span>{option.label}</span>
              </button>
            ))}
          </div>
        </div>

        {!commentsEnabled && isVideoOwner && (
          <Link
            href={`/studio/videos/${videoId}/edit`}
            className="text-xs font-medium text-veyro-coral hover:underline"
          >
            Manage comment settings in Studio
          </Link>
        )}
      </div>

      {!commentsEnabled && isVideoOwner && (
        <div className="flex items-center gap-2.5 rounded-card border border-veyro-gold/30 bg-veyro-gold/10 px-4 py-3 text-xs text-veyro-gold">
          <Lock size={15} className="shrink-0" aria-hidden="true" />
          <span>
            Comments are turned off for viewers. As the video owner, you can still view and delete existing comments below.
          </span>
        </div>
      )}

      {commentsEnabled &&
        (isSignedIn ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex items-start gap-3">
              <Avatar
                src={userLoaded ? user?.imageUrl : null}
                alt={
                  (userLoaded && (user?.fullName || user?.username)) ||
                  "Your avatar"
                }
                name={
                  (userLoaded && (user?.fullName || user?.username)) || "You"
                }
                size="sm"
              />
              <textarea
                value={body}
                onFocus={() => setComposerFocused(true)}
                onChange={(event) => setBody(event.target.value)}
                rows={composerFocused || body.length > 0 ? 2 : 1}
                maxLength={MAX_COMMENT_LENGTH}
                placeholder="Add a comment..."
                aria-label="Add a comment"
                className="min-h-10 w-full flex-1 resize-none border-b border-slate-700 bg-transparent px-1 py-2 text-sm text-white placeholder:text-veyro-muted outline-none transition focus:border-veyro-coral"
              />
            </div>

            {(composerFocused || body.length > 0 || Boolean(errorState)) && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-veyro-muted">
                  Plain text only · {body.trim().length}/{MAX_COMMENT_LENGTH}
                </span>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={submitting}
                    onClick={() => {
                      setBody("");
                      setErrorState(null);
                      setComposerFocused(false);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={submitting || body.trim().length === 0}
                  >
                    {submitting ? "Posting..." : "Comment"}
                  </Button>
                </div>
              </div>
            )}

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
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-white/[0.07] bg-veyro-surface p-4">
            <p className="text-sm text-veyro-muted">
              Sign in to join the conversation.
            </p>
            <Button type="button" size="sm" onClick={handleSignInRedirect}>
              Sign in to comment
            </Button>
          </div>
        ))}

      {comments.length === 0 ? (
        <p className="rounded-card border border-white/[0.05] bg-veyro-surface/40 px-4 py-6 text-center text-sm text-veyro-muted">
          No comments yet.
        </p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              isSignedIn={isSignedIn}
              onDeleted={handleCommentDeleted}
            />
          ))}
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={loadingMore}
            onClick={handleLoadMore}
          >
            {loadingMore ? "Loading..." : "Load more comments"}
          </Button>
        </div>
      )}
    </section>
  );
}
