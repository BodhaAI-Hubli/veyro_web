"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar, Button, Modal } from "@/components/ui";
import type { SubscribedChannel } from "@/features/channels/types";
import { formatSubscribers } from "@/features/videos";
import SubscribeButton from "./SubscribeButton";

interface ManageSubscriptionsButtonProps {
  channels: SubscribedChannel[];
}

export default function ManageSubscriptionsButton({
  channels,
}: ManageSubscriptionsButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="text-veyro-coral hover:text-white"
      >
        Manage
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Manage subscriptions"
        description={`Following ${channels.length} ${channels.length === 1 ? "channel" : "channels"} on VEYRO`}
      >
        <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
          {channels.map((channel) => (
            <div
              key={channel.id}
              className="flex items-center justify-between gap-3 rounded-control border border-white/[0.06] bg-veyro-bg/70 p-2.5"
            >
              <Link
                href={`/channel/${encodeURIComponent(channel.handle)}`}
                onClick={() => setOpen(false)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                <Avatar
                  src={channel.avatar_url}
                  alt={`${channel.channel_name} avatar`}
                  name={channel.channel_name}
                  size="sm"
                  ring={!channel.avatar_url}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {channel.channel_name}
                  </p>
                  <p className="truncate text-xs text-veyro-muted">
                    @{channel.handle} · {formatSubscribers(channel.subscriber_count)}
                  </p>
                </div>
              </Link>

              <SubscribeButton
                channelId={channel.id}
                initialSubscribed
                initialSubscriberCount={channel.subscriber_count}
                isSignedIn
                isOwnChannel={false}
                showSubscriberCount={false}
              />
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
