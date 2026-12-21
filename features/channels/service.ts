import { cacheLife, cacheTag, revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { normalizeRegionInput } from "@/config/regions";
import { publicSupabase } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isUuid, type PublicVideoRow, type VideoQueryResult } from "@/features/videos";
import {
  PUBLIC_VIDEO_FEED_SELECT,
  hydrateFeedRows,
} from "@/features/videos/service";
import type { Channel, UpdateChannelRegionResult } from "./types";

function normalizeChannelHandle(rawHandle: string): string {
  let decoded = rawHandle;
  try {
    decoded = decodeURIComponent(rawHandle);
  } catch {
    decoded = rawHandle;
  }

  return decoded.trim().replace(/^@+/, "").toLowerCase();
}

/**
 * Fetch a public channel by its unique handle (`^[a-z0-9._-]{3,30}$`).
 * Queries only public fields; never reads private profile columns.
 */
export async function getChannelByHandle(
  handle: string,
): Promise<Channel | null> {
  "use cache";
  cacheLife("minutes");

  const normalized = normalizeChannelHandle(handle);
  if (!normalized) return null;
  cacheTag("public-videos", `channel-${normalized}`);

  const { data, error } = await publicSupabase
    .from("channels")
    .select(
      "id, profile_id, channel_name, handle, description, avatar_url, banner_url, subscriber_count, region",
    )
    .eq("handle", normalized)
    .maybeSingle();

  if (error) {
    console.error("VEYRO channel lookup failed:", error.message);
    return null;
  }

  return (data as Channel | null) ?? null;
}

/**
 * Fetch public, ready videos belonging to a specific channel, newest first.
 */
export async function getChannelVideos(
  channelId: string,
  limit = 24,
): Promise<VideoQueryResult> {
  "use cache";
  cacheLife("minutes");

  const normalizedId = channelId.trim();
  if (!isUuid(normalizedId)) {
    return { videos: [], loadError: false };
  }
  cacheTag("public-videos", `channel-videos-${normalizedId}`);

  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));

  const { data, error } = await publicSupabase
    .from("videos")
    .select(PUBLIC_VIDEO_FEED_SELECT)
    .eq("channel_id", normalizedId)
    .eq("status", "ready")
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) {
    console.error("VEYRO channel videos lookup failed:", error.message);
    return { videos: [], loadError: true };
  }

  const rows = (data ?? []) as PublicVideoRow[];

  return {
    videos: await hydrateFeedRows(rows),
    loadError: false,
  };
}

export {
  getChannelViewerState,
  getUserSubscriptionsFeed,
  subscribeToChannel,
  unsubscribeFromChannel,
} from "./subscriptions";

/**
 * Return the signed-in creator's default channel district (`channels.region`),
 * or null when unauthenticated or unset.
 */
export async function getMyChannelDefaultRegion(): Promise<string | null> {
  const { userId } = await auth();
  if (!userId) return null;

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    const profileId = (profile as { id?: string } | null)?.id ?? null;
    if (!profileId) return null;

    const { data: channel } = await supabase
      .from("channels")
      .select("region")
      .eq("profile_id", profileId)
      .maybeSingle();

    const region = (channel as { region?: string | null } | null)?.region ?? null;
    return normalizeRegionInput(region).ok
      ? (normalizeRegionInput(region) as { ok: true; region: string | null }).region
      : null;
  } catch {
    return null;
  }
}

/**
 * Update the signed-in creator's default Karnataka district (`channels.region`).
 */
export async function updateChannelRegion(
  rawRegion: unknown,
): Promise<UpdateChannelRegionResult> {
  const normalized = normalizeRegionInput(rawRegion);
  if (!normalized.ok) {
    return { status: "invalid", message: normalized.message };
  }

  const { userId } = await auth();
  if (!userId) {
    return {
      status: "unauthenticated",
      message: "Please sign in to update your channel.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    const profileId = (profile as { id?: string } | null)?.id ?? null;
    if (profileError || !profileId) {
      return {
        status: "no_channel",
        message: "Complete onboarding before editing channel settings.",
      };
    }

    const { data: channel, error: channelError } = await supabase
      .from("channels")
      .select("id, handle, region")
      .eq("profile_id", profileId)
      .maybeSingle();

    const typedChannel = channel as {
      id?: string;
      handle?: string;
      region?: string | null;
    } | null;

    if (channelError || !typedChannel?.id) {
      return {
        status: "no_channel",
        message: "Create a channel before setting a default district.",
      };
    }

    const { error: updateError } = await supabase
      .from("channels")
      .update({ region: normalized.region })
      .eq("id", typedChannel.id)
      .eq("profile_id", profileId);

    if (updateError) {
      console.error("[VEYRO] Channel region update failed:", updateError.message);
      return {
        status: "error",
        message: "Could not save your channel district.",
      };
    }

    revalidatePath("/studio");
    revalidatePath("/studio/upload");
    revalidatePath("/local");
    revalidateTag("public-videos", { expire: 0 });
    if (typedChannel.handle) {
      revalidatePath(`/channel/${typedChannel.handle}`);
      revalidateTag(`channel-${typedChannel.handle}`, { expire: 0 });
    }
    if (typedChannel.region) {
      revalidateTag(`local-${typedChannel.region}`, { expire: 0 });
    }
    if (normalized.region) {
      revalidateTag(`local-${normalized.region}`, { expire: 0 });
    }

    return {
      status: "ok",
      channelId: typedChannel.id,
      region: normalized.region,
    };
  } catch (error) {
    console.error("[VEYRO] Channel region update threw:", error);
    return {
      status: "error",
      message: "Could not save your channel district.",
    };
  }
}
