import Link from "next/link";
import { Avatar } from "@/components/ui";
import { getViewerSubscriptionSummary } from "@/features/channels/subscriptions";

export default async function SidebarSubscriptions() {
  const summary = await getViewerSubscriptionSummary(5);

  if (!summary.isSignedIn || summary.loadError) {
    return null;
  }

  return (
    <section aria-label="Subscribed channels">
      <div className="my-4 border-t border-slate-800" />

      <h2 className="px-3 pb-2 text-xs font-semibold uppercase tracking-[0.15em] text-veyro-muted">
        Subscriptions
      </h2>

      {summary.channels.length === 0 ? (
        <div className="px-3 py-2 text-xs text-veyro-muted">
          <p>No channels followed yet.</p>
          <Link
            href="/subscriptions"
            className="mt-1.5 inline-flex min-h-10 items-center font-semibold text-veyro-coral hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            Browse subscriptions
          </Link>
        </div>
      ) : (
        <div className="space-y-1">
          {summary.channels.map((channel) => (
            <Link
              key={channel.id}
              href={`/channel/${encodeURIComponent(channel.handle)}`}
              className="group flex min-h-10 items-center gap-3 rounded-control px-3 py-1.5 text-sm text-veyro-secondary transition hover:bg-veyro-surface/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Avatar
                src={channel.avatar_url}
                alt={`${channel.channel_name} avatar`}
                name={channel.channel_name}
                size="xs"
                ring={!channel.avatar_url}
              />
              <span className="min-w-0 flex-1 truncate">
                {channel.channel_name}
              </span>
            </Link>
          ))}

          <Link
            href="/subscriptions"
            className="flex min-h-10 items-center rounded-control px-3 py-1.5 text-xs font-semibold text-veyro-coral transition hover:bg-veyro-surface/60 hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            Show more
          </Link>
        </div>
      )}
    </section>
  );
}
