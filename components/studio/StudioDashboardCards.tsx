import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import type {
  DashboardChecklist,
  DashboardWindowMetrics,
} from "@/features/channels/studio-dashboard";
import { formatCompactCount } from "@/features/videos/utils";

function formatDelta(current: number, previous: number): string {
  const diff = current - previous;
  if (diff > 0) return `+${formatCompactCount(diff)} vs prev 28d`;
  if (diff < 0) return `-${formatCompactCount(Math.abs(diff))} vs prev 28d`;
  return "No change vs prev 28d";
}

function deltaTone(current: number, previous: number): string {
  if (current > previous) return "text-emerald-400";
  if (current < previous) return "text-veyro-coral";
  return "text-veyro-muted";
}

export function StudioSummaryCards({
  metrics,
  unavailable,
}: {
  metrics: DashboardWindowMetrics | null;
  unavailable: boolean;
}) {
  if (unavailable || !metrics) {
    return (
      <section className="rounded-card border border-veyro-gold/30 bg-veyro-surface p-4 text-xs text-veyro-secondary">
        28-day channel deltas are not available yet. Apply the latest database
        migration to enable real subscriber, view, and like comparisons.
      </section>
    );
  }

  const cards = [
    {
      label: "Subscribers (28 days)",
      value: metrics.currentSubscribers,
      prev: metrics.prevSubscribers,
      totalLabel: `${formatCompactCount(metrics.totalSubscribers)} total`,
    },
    {
      label: "Views (28 days)",
      value: metrics.currentViews,
      prev: metrics.prevViews,
      totalLabel: `${formatCompactCount(metrics.totalViews)} total`,
    },
    {
      label: "Likes (28 days)",
      value: metrics.currentLikes,
      prev: metrics.prevLikes,
      totalLabel: `${metrics.readyVideoCount} ready videos`,
    },
  ];

  return (
    <div className="space-y-2.5">
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-card border border-slate-800 bg-veyro-surface p-4"
          >
            <p className="text-xs font-medium text-veyro-muted">{card.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-white">
              {formatCompactCount(card.value)}
            </p>
            <p
              className={`mt-1 text-xs font-medium ${deltaTone(card.value, card.prev)}`}
            >
              {formatDelta(card.value, card.prev)}
            </p>
            <p className="mt-1 text-[11px] text-veyro-muted">
              {card.totalLabel}
            </p>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-veyro-muted">
        Watch time, impressions, click-through rate, demographics, and revenue:
        not available yet.
      </p>
    </div>
  );
}

export function StudioChecklistCard({
  checklist,
}: {
  checklist: DashboardChecklist;
}) {
  const items = [
    {
      done: checklist.hasAvatar,
      label: "Add a channel photo",
      href: "/studio/customization",
    },
    {
      done: checklist.hasArea,
      label: "Set your Hubli-Dharwad area",
      href: "/studio/customization",
    },
    {
      done: checklist.hasReadyVideo,
      label: "Upload your first video",
      href: "/studio/upload",
    },
  ];

  if (items.every((item) => item.done)) return null;

  return (
    <section className="rounded-card border border-slate-800 bg-veyro-surface p-5">
      <h2 className="text-sm font-semibold text-white">
        Channel setup checklist
      </h2>
      <ul className="mt-3 space-y-2.5">
        {items.map((item) => (
          <li key={item.label}>
            <Link
              href={item.href}
              className="flex min-h-10 items-center gap-3 rounded-control border border-white/5 bg-veyro-bg px-3 py-2 text-xs transition hover:border-white/20"
            >
              {item.done ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className="h-4 w-4 shrink-0 text-veyro-gold"
                  aria-hidden="true"
                />
              )}
              <span
                className={
                  item.done
                    ? "text-veyro-muted line-through"
                    : "font-medium text-white"
                }
              >
                {item.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
