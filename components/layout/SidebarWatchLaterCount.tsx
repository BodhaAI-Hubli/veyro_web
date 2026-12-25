import { getViewerSubscriptionSummary } from "@/features/channels/subscriptions";

/**
 * Renders the signed-in viewer's real Watch later count pill inside Sidebar.
 * Returns null when signed out or when 0 videos are saved (never mocked).
 */
export default async function SidebarWatchLaterCount() {
  const summary = await getViewerSubscriptionSummary(1);
  if (!summary.isSignedIn || summary.loadError) {
    return null;
  }

  const count = summary.watchLaterCount ?? 0;
  if (count <= 0) {
    return null;
  }

  return (
    <span className="shrink-0 rounded-pill border border-white/10 bg-veyro-surface px-2 py-0.5 text-[10px] font-semibold tabular-nums text-veyro-secondary">
      {count}
    </span>
  );
}
