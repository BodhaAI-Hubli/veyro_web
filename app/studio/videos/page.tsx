import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Upload } from "lucide-react";
import StudioContentManager from "@/components/studio/StudioContentManager";
import StudioStorageBar from "@/components/studio/StudioStorageBar";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import {
  STUDIO_CONTENT_PAGE_SIZE,
  listCreatorContent,
  normalizeStudioContentType,
  normalizeStudioSort,
  normalizeStudioStatusFilter,
  normalizeStudioVisibilityFilter,
} from "@/features/videos/studio-content";

export const metadata: Metadata = {
  title: "Content · Creator Studio · VEYRO",
  description: "Manage videos, Shorts, filters, visibility, and bulk actions.",
};

type StudioVideosPageProps = {
  searchParams: Promise<{
    type?: string | string[];
    status?: string | string[];
    visibility?: string | string[];
    sort?: string | string[];
    q?: string | string[];
    page?: string | string[];
  }>;
};

function StudioVideosSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <Skeleton className="h-16 w-full rounded-card" />
      <Skeleton className="h-24 w-full rounded-card" />
      <Skeleton className="h-80 w-full rounded-card" />
    </div>
  );
}

function firstParam(raw?: string | string[]): string {
  return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
}

async function StudioVideosContent({ searchParams }: StudioVideosPageProps) {
  const resolved = await searchParams;
  const contentType = normalizeStudioContentType(resolved.type);
  const statusFilter = normalizeStudioStatusFilter(resolved.status);
  const visibilityFilter = normalizeStudioVisibilityFilter(resolved.visibility);
  const sort = normalizeStudioSort(resolved.sort);
  const search = firstParam(resolved.q);
  const rawPage = Number.parseInt(firstParam(resolved.page) || "1", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const result = await listCreatorContent({
    type: contentType,
    statusFilter,
    visibilityFilter,
    sort,
    search,
    page,
    pageSize: STUDIO_CONTENT_PAGE_SIZE,
  });

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Sign in to view your content"
          message="Manage your videos, Shorts, visibility settings, and drafts after signing in."
        />
      </div>
    );
  }

  if (result.status === "no_channel") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-8 text-center">
          <h1 className="text-xl font-bold text-white">Channel setup needed</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-veyro-muted">
            Finish creating your channel before uploading or managing videos.
          </p>
          <Link
            href="/onboarding"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-control bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Create channel
          </Link>
        </div>
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          title="Could not load your content"
          message="Please refresh the page to retry loading your Studio library."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Channel content</h1>
          <p className="mt-0.5 text-sm text-veyro-muted">
            Manage your videos and Shorts across Hubli-Dharwad.
          </p>
        </div>

        <Link
          href="/studio/upload"
          className="inline-flex h-10 items-center gap-2 rounded-control bg-veyro-coral px-4 text-sm font-semibold text-white transition hover:brightness-110"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>Upload MP4</span>
        </Link>
      </header>

      <StudioStorageBar
        usedBytes={result.usedBytes}
        quotaBytes={result.quotaBytes}
      />

      <StudioContentManager
        videos={result.videos}
        contentType={contentType}
        statusFilter={statusFilter}
        visibilityFilter={visibilityFilter}
        sort={sort}
        search={search}
        page={result.page}
        totalPages={result.totalPages}
        totalCount={result.totalCount}
      />
    </div>
  );
}

export default function StudioVideosPage(props: StudioVideosPageProps) {
  return (
    <Suspense fallback={<StudioVideosSkeleton />}>
      <StudioVideosContent {...props} />
    </Suspense>
  );
}
