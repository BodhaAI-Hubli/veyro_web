import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveChannelImageUrl } from "./image-url";
import {
  PUBLIC_VIDEO_FEED_SELECT,
  hydrateFeedRows,
} from "@/features/videos/service";
import type { PublicVideoRow } from "@/features/videos/types";
import { isUuid } from "@/features/videos/utils";
import type {
  ChannelViewerState,
  SidebarSubscriptionSummary,
  SubscribedChannel,
  SubscriptionMutationResult,
  UserSubscriptionsFeedResult,
} from "./types";

interface TargetChannelRow {
  id: string;
  profile_id: string;
  handle: string;
  subscriber_count: number | null;
}

interface SubscriptionJoinRow {
  channel_id: string;
  created_at: string;
  channels:
    | {
        id: string;
        channel_name: string;
        handle: string;
        avatar_url: string | null;
        avatar_storage_key?: string | null;
        subscriber_count: number | null;
      }
    | Array<{
        id: string;
        channel_name: string;
        handle: string;
        avatar_url: string | null;
        avatar_storage_key?: string | null;
        subscriber_count: number | null;
      }>
    | null;
}

function toSafeCount(value: number | null | undefined): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

function isSelfSubscribeTriggerError(error: {
  code?: string;
  message?: string;
}): boolean {
  const msg = (error.message ?? "").toLowerCase();
  return (
    error.code === "22023" ||
    msg.includes("self") ||
    msg.includes("own channel") ||
    msg.includes("prevent_self_subscription")
  );
}

function revalidateSubscriptionPaths(handle: string): void {
  const normalizedHandle = handle.trim().toLowerCase();
  if (normalizedHandle) {
    revalidateTag(`channel-${normalizedHandle}`, { expire: 0 });
    revalidatePath(`/channel/${normalizedHandle}`);
  }
  revalidatePath("/subscriptions");
  revalidatePath("/watch/[videoId]", "page");
}

async function resolveAuthenticatedSubscriptionContext(channelId: string): Promise<
  | {
      status: "ok";
      supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
      profileId: string;
      channel: TargetChannelRow;
    }
  | {
      status: "unauthenticated" | "not_found" | "error";
      message: string;
    }
> {
  const normalizedId = channelId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Channel not found." };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Sign in to subscribe." };
  }

  try {
    const supabase = await createServerSupabaseClient();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("[VEYRO] Subscription profile lookup failed:", profileError.message);
      return { status: "error", message: "Could not verify your account." };
    }

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return { status: "unauthenticated", message: "Finish setting up your account to subscribe." };
    }

    const { data: channel, error: channelError } = await supabase
      .from("channels")
      .select("id, profile_id, handle, subscriber_count")
      .eq("id", normalizedId)
      .maybeSingle();

    if (channelError) {
      console.error("[VEYRO] Target channel lookup failed:", channelError.message);
      return { status: "error", message: "Could not look up channel." };
    }

    if (!channel) {
      return { status: "not_found", message: "Channel not found." };
    }

    return {
      status: "ok",
      supabase,
      profileId,
      channel: channel as TargetChannelRow,
    };
  } catch (error) {
    console.error("[VEYRO] Subscription context failed:", error);
    return { status: "error", message: "Could not verify subscription request." };
  }
}

async function readChannelSubscriberCount(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  channelId: string,
  fallbackCount: number,
): Promise<number> {
  const { data } = await supabase
    .from("channels")
    .select("subscriber_count")
    .eq("id", channelId)
    .maybeSingle();

  const count = (data as { subscriber_count?: number | null } | null)?.subscriber_count;
  return count !== undefined ? toSafeCount(count) : toSafeCount(fallbackCount);
}

/**
 * Explicitly subscribe the signed-in viewer to a channel under RLS.
 * Duplicate key (23505) is treated as already subscribed (success).
 */
export async function subscribeToChannel(
  channelId: string,
): Promise<SubscriptionMutationResult> {
  const context = await resolveAuthenticatedSubscriptionContext(channelId);
  if (context.status !== "ok") {
    return { status: context.status, message: context.message };
  }

  const { supabase, profileId, channel } = context;

  if (channel.profile_id === profileId) {
    return {
      status: "self_subscribe",
      message: "You cannot subscribe to your own channel.",
    };
  }

  const { error: insertError } = await supabase
    .from("subscriptions")
    .insert({
      profile_id: profileId,
      channel_id: channel.id,
    });

  if (insertError) {
    if (insertError.code === "23505") {
      const subscriberCount = await readChannelSubscriberCount(
        supabase,
        channel.id,
        toSafeCount(channel.subscriber_count),
      );
      return { status: "ok", subscribed: true, subscriberCount };
    }

    if (insertError.code === "42501") {
      return {
        status: "no_public_videos",
        message: "This channel has no public videos yet",
      };
    }

    if (isSelfSubscribeTriggerError(insertError)) {
      return {
        status: "self_subscribe",
        message: "You cannot subscribe to your own channel.",
      };
    }

    console.error("[VEYRO] Subscription insert failed:", insertError.message);
    return {
      status: "error",
      message: "Could not subscribe right now. Please try again.",
    };
  }

  const subscriberCount = await readChannelSubscriberCount(
    supabase,
    channel.id,
    toSafeCount(channel.subscriber_count),
  );

  revalidateSubscriptionPaths(channel.handle);

  return {
    status: "ok",
    subscribed: true,
    subscriberCount,
  };
}

/**
 * Explicitly unsubscribe the signed-in viewer from a channel under RLS.
 * Deleting a missing row succeeds cleanly.
 */
export async function unsubscribeFromChannel(
  channelId: string,
): Promise<SubscriptionMutationResult> {
  const context = await resolveAuthenticatedSubscriptionContext(channelId);
  if (context.status !== "ok") {
    return { status: context.status, message: context.message };
  }

  const { supabase, profileId, channel } = context;

  const { error: deleteError } = await supabase
    .from("subscriptions")
    .delete()
    .eq("profile_id", profileId)
    .eq("channel_id", channel.id);

  if (deleteError) {
    console.error("[VEYRO] Subscription delete failed:", deleteError.message);
    return {
      status: "error",
      message: "Could not unsubscribe right now. Please try again.",
    };
  }

  const subscriberCount = await readChannelSubscriberCount(
    supabase,
    channel.id,
    toSafeCount(channel.subscriber_count),
  );

  revalidateSubscriptionPaths(channel.handle);

  return {
    status: "ok",
    subscribed: false,
    subscriberCount,
  };
}

/**
 * Read viewer-specific subscription and ownership state for a channel (uncached).
 */
export async function getChannelViewerState(
  channelId: string,
  channelProfileId: string,
): Promise<ChannelViewerState> {
  const normalizedId = channelId.trim();
  const { userId } = await auth();

  if (!userId || !isUuid(normalizedId)) {
    return { isSignedIn: Boolean(userId), isOwnChannel: false, isSubscribed: false };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    const profileId = (profile as { id?: string } | null)?.id ?? null;
    if (!profileId) {
      return { isSignedIn: true, isOwnChannel: false, isSubscribed: false };
    }

    if (profileId === channelProfileId) {
      return { isSignedIn: true, isOwnChannel: true, isSubscribed: false };
    }

    const { data: sub } = await supabase
      .from("subscriptions")
      .select("id")
      .eq("profile_id", profileId)
      .eq("channel_id", normalizedId)
      .maybeSingle();

    return {
      isSignedIn: true,
      isOwnChannel: false,
      isSubscribed: Boolean(sub),
    };
  } catch {
    return { isSignedIn: true, isOwnChannel: false, isSubscribed: false };
  }
}

/**
 * Load the authenticated user's subscribed channels and paginated feed of ready public videos.
 */
export async function getUserSubscriptionsFeed(options?: {
  page?: number;
  pageSize?: number;
  channelId?: string | null;
}): Promise<UserSubscriptionsFeedResult> {
  const pageSize = Math.max(1, Math.min(36, Math.floor(options?.pageSize ?? 12)));
  const requestedPage = Math.max(1, Math.floor(options?.page ?? 1));

  const { userId } = await auth();
  if (!userId) {
    return {
      status: "unauthenticated",
      channels: [],
      activeChannelId: null,
      videos: [],
      totalCount: 0,
      page: 1,
      pageSize,
      totalPages: 1,
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("[VEYRO] Subscriptions profile lookup failed:", profileError.message);
      return {
        status: "error",
        channels: [],
        activeChannelId: null,
        videos: [],
        totalCount: 0,
        page: 1,
        pageSize,
        totalPages: 1,
      };
    }

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return {
        status: "ok",
        channels: [],
        activeChannelId: null,
        videos: [],
        totalCount: 0,
        page: 1,
        pageSize,
        totalPages: 1,
      };
    }

    const { data: subRows, error: subError } = await supabase
      .from("subscriptions")
      .select(
        "channel_id, created_at, channels(id, channel_name, handle, avatar_url, avatar_storage_key, subscriber_count)",
      )
      .eq("profile_id", profileId)
      .order("created_at", { ascending: false });

    if (subError) {
      console.error("[VEYRO] Subscriptions list failed:", subError.message);
      return {
        status: "error",
        channels: [],
        activeChannelId: null,
        videos: [],
        totalCount: 0,
        page: 1,
        pageSize,
        totalPages: 1,
      };
    }

    const typedSubs = (subRows ?? []) as SubscriptionJoinRow[];
    const channels: SubscribedChannel[] = [];
    const channelIds: string[] = [];

    for (const row of typedSubs) {
      const ch = Array.isArray(row.channels) ? row.channels[0] : row.channels;
      if (!ch || !ch.id) continue;
      channelIds.push(ch.id);
      channels.push({
        id: ch.id,
        channel_name: ch.channel_name,
        handle: ch.handle,
        avatar_url: resolveChannelImageUrl(ch.avatar_storage_key, ch.avatar_url),
        subscriber_count: toSafeCount(ch.subscriber_count),
        subscribed_at: row.created_at,
      });
    }

    if (channelIds.length === 0) {
      return {
        status: "ok",
        channels: [],
        activeChannelId: null,
        videos: [],
        totalCount: 0,
        page: 1,
        pageSize,
        totalPages: 1,
      };
    }

    const rawFilterChannelId = options?.channelId?.trim() ?? "";
    const activeChannelId =
      isUuid(rawFilterChannelId) && channelIds.includes(rawFilterChannelId)
        ? rawFilterChannelId
        : null;
    const targetChannelIds = activeChannelId ? [activeChannelId] : channelIds;

    const { count, error: countError } = await supabase
      .from("videos")
      .select("id", { count: "exact", head: true })
      .in("channel_id", targetChannelIds)
      .eq("status", "ready")
      .eq("visibility", "public");

    if (countError) {
      console.error("[VEYRO] Subscriptions video count failed:", countError.message);
      return {
        status: "error",
        channels,
        activeChannelId,
        videos: [],
        totalCount: 0,
        page: 1,
        pageSize,
        totalPages: 1,
      };
    }

    const totalCount = typeof count === "number" ? Math.max(0, count) : 0;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const currentPage = Math.min(requestedPage, totalPages);

    if (totalCount === 0) {
      return {
        status: "ok",
        channels,
        activeChannelId,
        videos: [],
        totalCount: 0,
        page: 1,
        pageSize,
        totalPages: 1,
      };
    }

    const from = (currentPage - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data: videoRows, error: videoError } = await supabase
      .from("videos")
      .select(PUBLIC_VIDEO_FEED_SELECT)
      .in("channel_id", targetChannelIds)
      .eq("status", "ready")
      .eq("visibility", "public")
      .order("created_at", { ascending: false })
      .range(from, to);

    if (videoError) {
      console.error("[VEYRO] Subscriptions feed failed:", videoError.message);
      return {
        status: "error",
        channels,
        activeChannelId,
        videos: [],
        totalCount,
        page: currentPage,
        pageSize,
        totalPages,
      };
    }

    const videos = await hydrateFeedRows((videoRows ?? []) as PublicVideoRow[]);

    return {
      status: "ok",
      channels,
      activeChannelId,
      videos,
      totalCount,
      page: currentPage,
      pageSize,
      totalPages,
    };
  } catch (error) {
    console.error("[VEYRO] getUserSubscriptionsFeed failed:", error);
    return {
      status: "error",
      channels: [],
      activeChannelId: null,
      videos: [],
      totalCount: 0,
      page: 1,
      pageSize,
      totalPages: 1,
    };
  }
}

/**
 * Load a compact summary of channels the current viewer follows (for the Sidebar
 * subscription list and Home "For You" prioritization). Returns signed-out cleanly
 * when unauthenticated so callers never render viewer lists while signed out.
 */
export async function getViewerSubscriptionSummary(
  limit = 5,
): Promise<SidebarSubscriptionSummary> {
  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
  const { userId } = await auth();

  if (!userId) {
    return {
      isSignedIn: false,
      channels: [],
      allChannelIds: [],
      loadError: false,
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.error(
        "[VEYRO] Sidebar subscriptions profile lookup failed:",
        profileError.message,
      );
      return {
        isSignedIn: true,
        channels: [],
        allChannelIds: [],
        loadError: true,
      };
    }

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return {
        isSignedIn: true,
        channels: [],
        allChannelIds: [],
        loadError: false,
      };
    }

    const [{ data: subRows, error: subError }, savedCountRes] = await Promise.all([
      supabase
        .from("subscriptions")
        .select(
          "channel_id, created_at, channels(id, channel_name, handle, avatar_url, avatar_storage_key, subscriber_count)",
        )
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("saved_videos")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profileId),
    ]);

    if (subError) {
      console.error(
        "[VEYRO] Sidebar subscriptions list failed:",
        subError.message,
      );
      return {
        isSignedIn: true,
        channels: [],
        allChannelIds: [],
        loadError: true,
      };
    }

    const typedSubs = (subRows ?? []) as SubscriptionJoinRow[];
    const channels: SubscribedChannel[] = [];
    const allChannelIds: string[] = [];

    for (const row of typedSubs) {
      const ch = Array.isArray(row.channels) ? row.channels[0] : row.channels;
      if (!ch || !ch.id) continue;
      allChannelIds.push(ch.id);
      if (channels.length < safeLimit) {
        channels.push({
          id: ch.id,
          channel_name: ch.channel_name,
          handle: ch.handle,
          avatar_url: resolveChannelImageUrl(ch.avatar_storage_key, ch.avatar_url),
          subscriber_count: toSafeCount(ch.subscriber_count),
          subscribed_at: row.created_at,
        });
      }
    }

    const watchLaterCount =
      !savedCountRes.error && typeof savedCountRes.count === "number"
        ? Math.max(0, savedCountRes.count)
        : 0;

    return {
      isSignedIn: true,
      channels,
      allChannelIds,
      watchLaterCount,
      loadError: false,
    };
  } catch (error) {
    console.error("[VEYRO] getViewerSubscriptionSummary failed:", error);
    return {
      isSignedIn: true,
      channels: [],
      allChannelIds: [],
      loadError: true,
    };
  }
}
