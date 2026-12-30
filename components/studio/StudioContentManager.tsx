"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Search,
  Trash2,
} from "lucide-react";
import { Button, EmptyState, Modal } from "@/components/ui";
import StudioVideoActions from "@/components/studio/StudioVideoActions";
import VideoStatusBadge from "@/components/studio/VideoStatusBadge";
import type {
  StudioContentSort,
  StudioContentType,
} from "@/features/videos/studio-content";
import type {
  CreatorVideoItem,
  VideoStatus,
  VideoVisibility,
} from "@/features/videos/types";
import {
  formatCompactCount,
  formatUploadDate,
} from "@/features/videos/utils";

interface StudioContentManagerProps {
  videos: Array<CreatorVideoItem & { is_short: boolean }>;
  contentType: StudioContentType;
  statusFilter: VideoStatus | "all";
  visibilityFilter: VideoVisibility | "all";
  sort: StudioContentSort;
  search: string;
  page: number;
  totalPages: number;
  totalCount: number;
}

function buildContentHref(params: {
  type: StudioContentType;
  status: VideoStatus | "all";
  visibility: VideoVisibility | "all";
  sort: StudioContentSort;
  search: string;
  page: number;
}): string {
  const qs = new URLSearchParams();
  if (params.type !== "videos") qs.set("type", params.type);
  if (params.status !== "all") qs.set("status", params.status);
  if (params.visibility !== "all") qs.set("visibility", params.visibility);
  if (params.sort !== "newest") qs.set("sort", params.sort);
  if (params.search) qs.set("q", params.search);
  if (params.page > 1) qs.set("page", String(params.page));
  const str = qs.toString();
  return str ? `/studio/videos?${str}` : "/studio/videos";
}

export default function StudioContentManager({
  videos,
  contentType,
  statusFilter,
  visibilityFilter,
  sort,
  search,
  page,
  totalPages,
  totalCount,
}: StudioContentManagerProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNotice, setBulkNotice] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const visibleIds = videos.map((v) => v.id);
  const allSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleAll() {
    setSelectedIds(allSelected ? [] : visibleIds);
  }

  function navigateFilter(patch: Partial<{
    type: StudioContentType;
    status: VideoStatus | "all";
    visibility: VideoVisibility | "all";
    sort: StudioContentSort;
    search: string;
    page: number;
  }>) {
    setSelectedIds([]);
    router.push(
      buildContentHref({
        type: patch.type ?? contentType,
        status: patch.status ?? statusFilter,
        visibility: patch.visibility ?? visibilityFilter,
        sort: patch.sort ?? sort,
        search: patch.search ?? search,
        page: patch.page ?? 1,
      }),
    );
  }

  async function handleBulkVisibility(visibility: VideoVisibility) {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setBulkNotice(null);

    try {
      const res = await fetch("/api/studio/videos/bulk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoIds: selectedIds, visibility }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        updatedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setBulkNotice({
          tone: "error",
          text: payload.error || "Could not update visibility.",
        });
        return;
      }
      setBulkNotice({
        tone: "ok",
        text: `Updated ${payload.updatedCount ?? selectedIds.length} item(s) to ${visibility}.`,
      });
      setSelectedIds([]);
      router.refresh();
    } catch {
      setBulkNotice({
        tone: "error",
        text: "Network error during bulk update.",
      });
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setBulkNotice(null);

    try {
      const res = await fetch("/api/studio/videos/bulk", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoIds: selectedIds }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        deletedCount?: number;
        failedCount?: number;
        error?: string;
      };

      if (!res.ok) {
        setBulkNotice({
          tone: "error",
          text: payload.error || "Could not delete selected items.",
        });
        return;
      }

      const deleted = payload.deletedCount ?? 0;
      const failed = payload.failedCount ?? 0;
      setBulkNotice({
        tone: failed > 0 ? "error" : "ok",
        text:
          failed > 0
            ? `Deleted ${deleted} item(s). ${failed} item(s) could not be deleted — please retry.`
            : `Deleted ${deleted} item(s) and requested storage cleanup.`,
      });
      setConfirmDeleteOpen(false);
      setSelectedIds([]);
      router.refresh();
    } catch {
      setBulkNotice({
        tone: "error",
        text: "Network error while deleting selected items.",
      });
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Videos / Shorts tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08]">
        <div role="tablist" aria-label="Content type" className="flex gap-1">
          {(["videos", "shorts"] as const).map((tab) => {
            const active = contentType === tab;
            return (
              <Link
                key={tab}
                role="tab"
                aria-selected={active}
                href={buildContentHref({
                  type: tab,
                  status: statusFilter,
                  visibility: visibilityFilter,
                  sort,
                  search,
                  page: 1,
                })}
                className={`relative inline-flex min-h-11 items-center px-4 text-sm font-semibold capitalize transition ${
                  active ? "text-white" : "text-veyro-muted hover:text-white"
                }`}
              >
                {tab}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-0.5 rounded-pill bg-veyro-coral"
                  />
                )}
              </Link>
            );
          })}
        </div>

        <p className="pb-2 text-xs text-veyro-muted">
          {totalCount} {totalCount === 1 ? "item" : "items"}
        </p>
      </div>

      {/* Filters, sort, search */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              navigateFilter({ status: e.target.value as VideoStatus | "all" })
            }
            className="h-9 rounded-control border border-slate-700 bg-veyro-surface px-2.5 text-xs text-white outline-none focus:border-veyro-coral"
          >
            <option value="all">All statuses</option>
            <option value="ready">Ready</option>
            <option value="draft">Draft</option>
            <option value="uploaded">Uploaded</option>
            <option value="processing">Processing</option>
            <option value="failed">Failed</option>
          </select>

          <select
            aria-label="Filter by visibility"
            value={visibilityFilter}
            onChange={(e) =>
              navigateFilter({
                visibility: e.target.value as VideoVisibility | "all",
              })
            }
            className="h-9 rounded-control border border-slate-700 bg-veyro-surface px-2.5 text-xs text-white outline-none focus:border-veyro-coral"
          >
            <option value="all">All visibility</option>
            <option value="public">Public</option>
            <option value="unlisted">Unlisted</option>
            <option value="private">Private</option>
          </select>

          <select
            aria-label="Sort content"
            value={sort}
            onChange={(e) =>
              navigateFilter({ sort: e.target.value as StudioContentSort })
            }
            className="h-9 rounded-control border border-slate-700 bg-veyro-surface px-2.5 text-xs text-white outline-none focus:border-veyro-coral"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="views">Most viewed</option>
            <option value="likes">Most liked</option>
          </select>
        </div>

        <form
          action="/studio/videos"
          method="GET"
          className="flex w-full items-center gap-2 md:w-64"
        >
          {contentType !== "videos" && (
            <input type="hidden" name="type" value={contentType} />
          )}
          {statusFilter !== "all" && (
            <input type="hidden" name="status" value={statusFilter} />
          )}
          {visibilityFilter !== "all" && (
            <input type="hidden" name="visibility" value={visibilityFilter} />
          )}
          {sort !== "newest" && <input type="hidden" name="sort" value={sort} />}
          <div className="flex min-w-0 flex-1 items-center rounded-pill border border-white/10 bg-veyro-surface px-3">
            <Search
              size={14}
              className="shrink-0 text-veyro-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              defaultValue={search}
              placeholder={`Search ${contentType}...`}
              aria-label={`Search ${contentType}`}
              className="h-9 min-w-0 flex-1 bg-transparent px-2 text-xs text-white outline-none placeholder:text-veyro-muted"
            />
          </div>
        </form>
      </div>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-veyro-coral/40 bg-veyro-surface px-4 py-3"
        >
          <span className="text-xs font-semibold text-white">
            {selectedIds.length} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={bulkBusy}
              onClick={() => handleBulkVisibility("public")}
            >
              Set Public
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={bulkBusy}
              onClick={() => handleBulkVisibility("unlisted")}
            >
              Set Unlisted
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={bulkBusy}
              onClick={() => handleBulkVisibility("private")}
            >
              Set Private
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={bulkBusy}
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </Button>
          </div>
        </div>
      )}

      {bulkNotice && (
        <p
          role={bulkNotice.tone === "error" ? "alert" : "status"}
          className={`rounded-control border px-3 py-2 text-xs ${
            bulkNotice.tone === "error"
              ? "border-veyro-coral/40 bg-veyro-coral/10 text-veyro-coral"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          {bulkNotice.text}
        </p>
      )}

      {videos.length === 0 ? (
        <EmptyState
          title={`No ${contentType} match these filters`}
          message="Try clearing your search or status filter, or upload a new MP4."
          icon={<Film className="h-6 w-6 text-veyro-muted" />}
        />
      ) : (
        <>
          {/* Desktop table (lg+) */}
          <div className="hidden overflow-x-auto rounded-card border border-slate-800 bg-veyro-surface lg:block">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wide text-veyro-muted">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all visible items"
                      className="h-4 w-4 accent-veyro-coral"
                    />
                  </th>
                  <th className="px-3 py-3">Video</th>
                  <th className="px-3 py-3">Visibility</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3 text-right">Views</th>
                  <th className="px-3 py-3 text-right">Comments</th>
                  <th className="px-3 py-3 text-right">Likes</th>
                  <th className="px-3 py-3 text-right">Dislikes</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {videos.map((video) => {
                  const selected = selectedIds.includes(video.id);
                  return (
                    <tr
                      key={video.id}
                      className={
                        selected ? "bg-veyro-coral/5" : "hover:bg-white/[0.02]"
                      }
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleOne(video.id)}
                          aria-label={`Select ${video.title}`}
                          className="h-4 w-4 accent-veyro-coral"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <Link
                            href={`/studio/videos/${video.id}/edit`}
                            className="relative aspect-video w-24 shrink-0 overflow-hidden rounded bg-veyro-bg"
                          >
                            {video.thumbnail_url ? (
                              <Image
                                src={video.thumbnail_url}
                                alt={video.title}
                                fill
                                sizes="96px"
                                unoptimized
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-veyro-muted">
                                <Film className="h-4 w-4" aria-hidden="true" />
                              </div>
                            )}
                          </Link>
                          <Link
                            href={`/studio/videos/${video.id}/edit`}
                            className="line-clamp-2 max-w-[240px] text-sm font-semibold text-white hover:text-veyro-coral"
                          >
                            {video.title}
                          </Link>
                        </div>
                      </td>
                      <td className="px-3 py-3 capitalize text-veyro-secondary">
                        {video.visibility}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-veyro-muted">
                        {formatUploadDate(video.created_at)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-white">
                        {formatCompactCount(video.view_count)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-white">
                        {formatCompactCount(video.comment_count)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-white">
                        {formatCompactCount(video.like_count)}
                      </td>
                      <td
                        className="px-3 py-3 text-right tabular-nums text-veyro-muted"
                        title="Private creator-only count"
                      >
                        {formatCompactCount(video.dislike_count)}
                      </td>
                      <td className="px-3 py-3">
                        <VideoStatusBadge
                          status={video.status}
                          processingError={video.processing_error}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          <StudioVideoActions
                            videoId={video.id}
                            videoTitle={video.title}
                            isWatchable={video.status === "ready"}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile card layout (< lg) */}
          <div className="space-y-3 lg:hidden">
            {videos.map((video) => {
              const selected = selectedIds.includes(video.id);
              return (
                <article
                  key={video.id}
                  className={`space-y-3 rounded-card border p-4 ${
                    selected
                      ? "border-veyro-coral/50 bg-veyro-surface"
                      : "border-slate-800 bg-veyro-surface"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleOne(video.id)}
                      aria-label={`Select ${video.title}`}
                      className="mt-1 h-4 w-4 shrink-0 accent-veyro-coral"
                    />
                    <Link
                      href={`/studio/videos/${video.id}/edit`}
                      className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-control bg-veyro-bg"
                    >
                      {video.thumbnail_url ? (
                        <Image
                          src={video.thumbnail_url}
                          alt={video.title}
                          fill
                          sizes="112px"
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-veyro-muted">
                          <Film className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Link
                        href={`/studio/videos/${video.id}/edit`}
                        className="line-clamp-2 text-sm font-semibold text-white hover:text-veyro-coral"
                      >
                        {video.title}
                      </Link>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-veyro-muted">
                        <span className="capitalize text-veyro-secondary">
                          {video.visibility}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatUploadDate(video.created_at)}</span>
                      </div>
                      <VideoStatusBadge
                        status={video.status}
                        processingError={video.processing_error}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 rounded-control bg-veyro-bg px-3 py-2 text-center text-[11px]">
                    <div>
                      <p className="text-veyro-muted">Views</p>
                      <p className="font-semibold tabular-nums text-white">
                        {formatCompactCount(video.view_count)}
                      </p>
                    </div>
                    <div>
                      <p className="text-veyro-muted">Comments</p>
                      <p className="font-semibold tabular-nums text-white">
                        {formatCompactCount(video.comment_count)}
                      </p>
                    </div>
                    <div>
                      <p className="text-veyro-muted">Likes</p>
                      <p className="font-semibold tabular-nums text-white">
                        {formatCompactCount(video.like_count)}
                      </p>
                    </div>
                    <div>
                      <p className="text-veyro-muted">Dislikes</p>
                      <p className="font-semibold tabular-nums text-veyro-muted">
                        {formatCompactCount(video.dislike_count)}
                      </p>
                    </div>
                  </div>

                  <StudioVideoActions
                    videoId={video.id}
                    videoTitle={video.title}
                    isWatchable={video.status === "ready"}
                  />
                </article>
              );
            })}
          </div>
        </>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-between rounded-card border border-slate-800 bg-veyro-surface px-4 py-3 text-sm"
        >
          <span className="text-xs text-veyro-muted">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            {page > 1 && (
              <Link
                href={buildContentHref({
                  type: contentType,
                  status: statusFilter,
                  visibility: visibilityFilter,
                  sort,
                  search,
                  page: page - 1,
                })}
                className="inline-flex h-9 items-center gap-1 rounded-control border border-slate-700 bg-veyro-surface-alt px-3 text-xs font-medium text-white hover:border-slate-500"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={buildContentHref({
                  type: contentType,
                  status: statusFilter,
                  visibility: visibilityFilter,
                  sort,
                  search,
                  page: page + 1,
                })}
                className="inline-flex h-9 items-center gap-1 rounded-control border border-slate-700 bg-veyro-surface-alt px-3 text-xs font-medium text-white hover:border-slate-500"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </nav>
      )}

      <Modal
        open={confirmDeleteOpen}
        onClose={() => {
          if (!bulkBusy) setConfirmDeleteOpen(false);
        }}
        disableClose={bulkBusy}
        title={`Delete ${selectedIds.length} selected item(s)?`}
        description="Selected items will be deleted permanently along with best-effort B2 storage cleanup. Partial failures will be reported."
      >
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={bulkBusy}
            onClick={() => setConfirmDeleteOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={bulkBusy}
            onClick={handleBulkDelete}
          >
            {bulkBusy ? "Deleting..." : "Confirm delete"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
