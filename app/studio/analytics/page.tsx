import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BarChart3 } from "lucide-react";
import DailyBarChart from "@/components/studio/DailyBarChart";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import {
  getCreatorDailyAnalytics,
  normalizeAnalyticsRange,
  type AnalyticsRangeDays,
} from "@/features/channels/analytics";
import { formatCompactCount } from "@/features/videos/utils";

export const metadata: Metadata = {
  title: "Analytics · Creator Studio · VEYRO",
  description: "Track daily views, subscribers, likes, and comments for your channel.",
};

type AnalyticsPageProps = {
  searchParams: Promise<{ range?: string | string[] }>;
};

const RANGE_OPTIONS: ReadonlyArray<{ days: AnalyticsRangeDays; label: string }> = [
  { days: 7, label: "7 days" },
  { days: 28, label: "28 days" },
  { days: 90, label: "90 days" },
];

function AnalyticsSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <Skeleton className="h-16 w-full rounded-card" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-60 rounded-card" />
        <Skeleton className="h-60 rounded-card" />
        <Skeleton className="h-60 rounded-card" />
        <Skeleton className="h-60 rounded-card" />
      </div>
    </div>
  );
}

async function AnalyticsContent({ searchParams }: AnalyticsPageProps) {
  const resolved = await searchParams;
  const activeRange = normalizeAnalyticsRange(resolved.range);
  const result = await getCreatorDailyAnalytics(resolved.range);

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Sign in to view analytics"
          message="Your channel performance charts are available after signing in."
        />
      </div>
    );
  }

  if (result.status === "no_channel") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Channel setup needed"
          message="Create your channel first to track views and subscriber growth."
        />
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          title="Could not load analytics"
          message="Please refresh the page to retry loading daily counts."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-veyro-coral">
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Creator Analytics</span>
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Channel performance
          </h1>
          <p className="mt-0.5 text-sm text-veyro-muted">
            Daily counts grouped in IST (Asia/Kolkata). Viewer and subscriber
            identities are never exposed.
          </p>
        </div>

        <nav aria-label="Analytics range" className="flex items-center gap-2">
          {RANGE_OPTIONS.map((opt) => {
            const active = activeRange === opt.days;
            return (
              <Link
                key={opt.days}
                href={`/studio/analytics?range=${opt.days}`}
                aria-current={active ? "true" : undefined}
                className={`inline-flex min-h-9 items-center rounded-pill border px-3.5 text-xs font-semibold transition ${
                  active
                    ? "border-transparent bg-veyro-coral text-white"
                    : "border-white/10 bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
                }`}
              >
                {opt.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {result.status === "unavailable" ? (
        <div className="rounded-card border border-veyro-gold/30 bg-veyro-surface p-5 text-sm text-veyro-secondary">
          Daily analytics charts are not available yet. Apply migration{" "}
          <code className="rounded bg-veyro-bg px-1.5 py-0.5 text-xs text-veyro-gold">
            20261229000000_channel_and_studio_v2.sql
          </code>{" "}
          in Supabase SQL Editor to enable real daily counts.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <DailyBarChart
            title={`Views (last ${result.rangeDays} days)`}
            total={result.totals.views}
            unitLabel="views"
            accent="coral"
            data={result.series.map((p) => ({ day: p.day, value: p.views }))}
          />
          <DailyBarChart
            title={`New subscribers (last ${result.rangeDays} days)`}
            total={result.totals.newSubscribers}
            unitLabel="subscribers"
            accent="gold"
            data={result.series.map((p) => ({
              day: p.day,
              value: p.newSubscribers,
            }))}
          />
          <DailyBarChart
            title={`Likes (last ${result.rangeDays} days)`}
            total={result.totals.likes}
            unitLabel="likes"
            accent="coral"
            data={result.series.map((p) => ({ day: p.day, value: p.likes }))}
          />
          <DailyBarChart
            title={`Comments (last ${result.rangeDays} days)`}
            total={result.totals.comments}
            unitLabel="comments"
            accent="gold"
            data={result.series.map((p) => ({ day: p.day, value: p.comments }))}
          />
        </div>
      )}

      {/* Top videos (all-time stored counts) */}
      <section className="rounded-card border border-slate-800 bg-veyro-surface p-5">
        <h2 className="text-base font-semibold text-white">
          Top videos (all-time views)
        </h2>
        {result.topVideos.length === 0 ? (
          <p className="mt-3 text-xs text-veyro-muted">
            No ready videos yet.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-800">
            {result.topVideos.map((video) => (
              <div
                key={video.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <Link
                  href={`/studio/videos/${video.id}/edit`}
                  className="min-w-0 flex-1 truncate font-medium text-white hover:text-veyro-coral"
                >
                  {video.title}
                </Link>
                <div className="flex items-center gap-4 text-xs text-veyro-muted tabular-nums">
                  <span>{formatCompactCount(video.viewCount)} views</span>
                  <span>{formatCompactCount(video.likeCount)} likes</span>
                  <span>{formatCompactCount(video.commentCount)} comments</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-card border border-white/10 bg-veyro-surface/60 p-4 text-xs text-veyro-muted">
        <p className="font-semibold text-veyro-secondary">
          Metrics not available yet
        </p>
        <p className="mt-1">
          Watch time, average view duration, impressions, click-through rate,
          audience demographics, traffic sources, and revenue are not collected
          today, so no estimates or placeholder charts are shown.
        </p>
      </section>
    </div>
  );
}

export default function StudioAnalyticsPage(props: AnalyticsPageProps) {
  return (
    <Suspense fallback={<AnalyticsSkeleton />}>
      <AnalyticsContent {...props} />
    </Suspense>
  );
}
