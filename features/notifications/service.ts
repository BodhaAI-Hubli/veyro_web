import { auth } from "@clerk/nextjs/server";
import { resolveChannelImageUrl } from "@/features/channels/image-url";
import { resolvePublicThumbnailUrl } from "@/features/videos/hydration";
import { isUuid } from "@/features/videos/utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  GetNotificationsResult,
  HideNotificationResult,
  MarkAllNotificationsReadResult,
  MarkNotificationReadResult,
  MuteChannelResult,
  NotificationItem,
} from "./types";
import {
  buildFallbackNotificationMessage,
  buildFallbackTargetUrl,
  clampNotificationLimit,
  normalizeNotificationFilter,
  normalizeNotificationType,
  sanitizeNotificationTargetUrl,
} from "./utils";

interface RawNotificationRow {
  id: string;
  profile_id: string;
  actor_profile_id?: string | null;
  type: string;
  video_id?: string | null;
  comment_id?: string | null;
  channel_id?: string | null;
  title?: string | null;
  message?: string | null;
  target_url?: string | null;
  is_read?: boolean | null;
  is_hidden?: boolean | null;
  created_at: string;
}

interface ActorChannelRow {
  id?: string | null;
  profile_id: string;
  channel_name: string | null;
  handle: string | null;
  avatar_url: string | null;
  avatar_storage_key?: string | null;
}

interface ActorProfileRow {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
}

interface VideoMetaRow {
  id: string;
  title: string | null;
  is_short?: boolean | null;
  thumbnail_url?: string | null;
  thumbnail_storage_key?: string | null;
}

const FULL_NOTIFICATION_SELECT =
  "id, profile_id, actor_profile_id, type, video_id, comment_id, channel_id, title, message, target_url, is_read, is_hidden, created_at";

const LEGACY_NOTIFICATION_SELECT =
  "id, profile_id, actor_profile_id, type, video_id, comment_id, is_read, created_at";

async function resolveCurrentProfileId(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  userId: string,
): Promise<string | null> {
  const { data } = await supabase
    .from("profiles")
    .select("id")
    .eq("clerk_user_id", userId)
    .maybeSingle();

  return (data as { id?: string } | null)?.id ?? null;
}

async function fetchUnreadCount(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  profileId: string,
): Promise<number> {
  const primary = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", profileId)
    .eq("is_read", false)
    .eq("is_hidden", false);

  if (!primary.error) {
    return typeof primary.count === "number" && Number.isFinite(primary.count)
      ? Math.max(0, primary.count)
      : 0;
  }

  // Fallback when `is_hidden` column isn't applied yet (pre-migration deploy safety)
  if (primary.error.code === "42703") {
    const fallback = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", profileId)
      .eq("is_read", false);

    return !fallback.error &&
      typeof fallback.count === "number" &&
      Number.isFinite(fallback.count)
      ? Math.max(0, fallback.count)
      : 0;
  }

  return 0;
}

/**
 * Fetch the signed-in user's visible (`is_hidden = false`) notifications plus
 * exact unread count. Never persists expiring signed URLs — resolves channel
 * avatars via `NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL` and thumbnails fresh on read.
 */
export async function getNotifications(options?: {
  filter?: string | string[] | null;
  limit?: string | number | null;
}): Promise<GetNotificationsResult> {
  const filter = normalizeNotificationFilter(options?.filter);
  const limit = clampNotificationLimit(options?.limit);

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated" };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const profileId = await resolveCurrentProfileId(supabase, userId);
    if (!profileId) {
      return { status: "no_profile" };
    }

    const buildQuery = (selectCols: string, filterHidden: boolean) => {
      let query = supabase
        .from("notifications")
        .select(selectCols)
        .eq("profile_id", profileId);

      if (filterHidden) {
        query = query.eq("is_hidden", false);
      }
      if (filter === "unread") {
        query = query.eq("is_read", false);
      }

      return query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit + 1);
    };

    const [listRes, unreadCount] = await Promise.all([
      buildQuery(FULL_NOTIFICATION_SELECT, true),
      fetchUnreadCount(supabase, profileId),
    ]);

    let rawData: unknown = listRes.data;
    let queryError = listRes.error;

    if (queryError?.code === "42703") {
      const legacyRes = await buildQuery(LEGACY_NOTIFICATION_SELECT, false);
      rawData = legacyRes.data;
      queryError = legacyRes.error;
    }

    if (queryError) {
      console.error("[VEYRO] Failed to load notifications:", queryError.message);
      return { status: "error" };
    }

    const allRows = (rawData ?? []) as RawNotificationRow[];
    const hasMore = allRows.length > limit;
    const rows = allRows.slice(0, limit);

    if (rows.length === 0) {
      return {
        status: "ok",
        notifications: [],
        unreadCount,
        filter,
        hasMore: false,
      };
    }

    const actorIds = Array.from(
      new Set(
        rows
          .map((r) => r.actor_profile_id)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const videoIds = Array.from(
      new Set(
        rows
          .map((r) => r.video_id)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const [channelsRes, profilesRes, videosRes] = await Promise.all([
      actorIds.length > 0
        ? supabase
            .from("channels")
            .select(
              "id, profile_id, channel_name, handle, avatar_url, avatar_storage_key",
            )
            .in("profile_id", actorIds)
        : Promise.resolve({ data: [], error: null }),
      actorIds.length > 0
        ? supabase
            .from("public_profiles")
            .select("id, display_name, username, avatar_url")
            .in("id", actorIds)
        : Promise.resolve({ data: [], error: null }),
      videoIds.length > 0
        ? supabase
            .from("videos")
            .select("id, title, is_short, thumbnail_url, thumbnail_storage_key")
            .in("id", videoIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const channelByProfile = new Map<string, ActorChannelRow>();
    for (const row of (channelsRes.data ?? []) as ActorChannelRow[]) {
      channelByProfile.set(row.profile_id, row);
    }

    const profileById = new Map<string, ActorProfileRow>();
    for (const row of (profilesRes.data ?? []) as ActorProfileRow[]) {
      profileById.set(row.id, row);
    }

    const videoById = new Map<string, VideoMetaRow>();
    const thumbByVideoId = new Map<string, string | null>();
    const videoRows = (videosRes.data ?? []) as VideoMetaRow[];

    await Promise.all(
      videoRows.map(async (vid) => {
        videoById.set(vid.id, vid);
        const thumb = await resolvePublicThumbnailUrl({
          thumbnail_url: vid.thumbnail_url ?? null,
          thumbnail_storage_key: vid.thumbnail_storage_key ?? null,
        });
        thumbByVideoId.set(vid.id, thumb);
      }),
    );

    const notifications: NotificationItem[] = rows.map((row) => {
      const type = normalizeNotificationType(row.type);
      const actorChannel = row.actor_profile_id
        ? channelByProfile.get(row.actor_profile_id)
        : undefined;
      const actorProfile = row.actor_profile_id
        ? profileById.get(row.actor_profile_id)
        : undefined;
      const video = row.video_id ? videoById.get(row.video_id) : undefined;

      const actorName =
        actorChannel?.channel_name?.trim() ||
        actorProfile?.display_name?.trim() ||
        actorProfile?.username?.trim() ||
        "Someone";

      const actorAvatarUrl = actorChannel
        ? resolveChannelImageUrl(
            actorChannel.avatar_storage_key,
            actorChannel.avatar_url ?? actorProfile?.avatar_url,
          )
        : actorProfile?.avatar_url?.trim() || null;

      const fallbackUrl = buildFallbackTargetUrl({
        type,
        videoId: row.video_id ?? null,
        isShort: Boolean(video?.is_short),
        actorHandle: actorChannel?.handle ?? null,
      });

      const rawMessage = row.message?.trim();
      const message = rawMessage
        ? rawMessage.startsWith(actorName)
          ? rawMessage.slice(actorName.length).trim()
          : rawMessage
        : buildFallbackNotificationMessage({
            type,
            videoTitle: video?.title ?? null,
            isShort: Boolean(video?.is_short),
          });

      const showVideoThumb =
        type !== "subscription" &&
        type !== "channel_update" &&
        Boolean(row.video_id);

      return {
        id: row.id,
        type,
        title: row.title?.trim() || "",
        message,
        targetUrl: sanitizeNotificationTargetUrl(row.target_url, fallbackUrl),
        isRead: row.is_read === true,
        createdAt: row.created_at,
        actorName,
        actorHandle: actorChannel?.handle ?? null,
        actorAvatarUrl,
        actorChannelId: actorChannel?.id ?? null,
        videoId: row.video_id ?? null,
        videoTitle: video?.title ?? null,
        videoThumbnailUrl: showVideoThumb
          ? (thumbByVideoId.get(row.video_id as string) ?? null)
          : null,
        commentId: row.comment_id ?? null,
        channelId: row.channel_id ?? null,
      };
    });

    return {
      status: "ok",
      notifications,
      unreadCount,
      filter,
      hasMore,
    };
  } catch (error) {
    console.error("[VEYRO] getNotifications threw:", error);
    return { status: "error" };
  }
}

/** Mark a single notification owned by the caller as read. */
export async function markNotificationRead(
  notificationId: string,
): Promise<MarkNotificationReadResult> {
  const cleanId = notificationId.trim();
  if (!isUuid(cleanId)) {
    return { status: "invalid" };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated" };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const profileId = await resolveCurrentProfileId(supabase, userId);
    if (!profileId) {
      return { status: "not_found" };
    }

    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", cleanId)
      .eq("profile_id", profileId)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("[VEYRO] markNotificationRead failed:", error.message);
      return { status: "error" };
    }

    if (!data) {
      return { status: "not_found" };
    }

    const unreadCount = await fetchUnreadCount(supabase, profileId);
    return { status: "ok", id: cleanId, unreadCount };
  } catch (error) {
    console.error("[VEYRO] markNotificationRead threw:", error);
    return { status: "error" };
  }
}

/** Hide a single notification owned by the caller (`is_hidden = true`). */
export async function hideNotification(
  notificationId: string,
): Promise<HideNotificationResult> {
  const cleanId = notificationId.trim();
  if (!isUuid(cleanId)) {
    return { status: "invalid" };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated" };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const profileId = await resolveCurrentProfileId(supabase, userId);
    if (!profileId) {
      return { status: "not_found" };
    }

    const { data, error } = await supabase
      .from("notifications")
      .update({ is_hidden: true })
      .eq("id", cleanId)
      .eq("profile_id", profileId)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("[VEYRO] hideNotification failed:", error.message);
      return { status: "error" };
    }

    if (!data) {
      return { status: "not_found" };
    }

    const unreadCount = await fetchUnreadCount(supabase, profileId);
    return { status: "ok", id: cleanId, unreadCount };
  } catch (error) {
    console.error("[VEYRO] hideNotification threw:", error);
    return { status: "error" };
  }
}

/**
 * Mute all future notifications from a specific channel for the signed-in user.
 * Idempotent: treats Postgres duplicate key `23505` as success (no UPDATE grant needed).
 */
export async function muteNotificationChannel(
  channelId: string,
): Promise<MuteChannelResult> {
  const cleanId = channelId.trim();
  if (!isUuid(cleanId)) {
    return { status: "invalid" };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated" };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const profileId = await resolveCurrentProfileId(supabase, userId);
    if (!profileId) {
      return { status: "not_found" };
    }

    const { data: channel } = await supabase
      .from("channels")
      .select("id")
      .eq("id", cleanId)
      .maybeSingle();

    if (!channel) {
      return { status: "not_found" };
    }

    const { error } = await supabase
      .from("muted_notification_channels")
      .insert({ profile_id: profileId, channel_id: cleanId });

    if (error && error.code !== "23505") {
      console.error("[VEYRO] muteNotificationChannel failed:", error.message);
      return { status: "error" };
    }

    return { status: "ok", channelId: cleanId };
  } catch (error) {
    console.error("[VEYRO] muteNotificationChannel threw:", error);
    return { status: "error" };
  }
}

/** Mark all visible unread notifications owned by the caller as read. */
export async function markAllNotificationsRead(): Promise<MarkAllNotificationsReadResult> {
  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated" };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const profileId = await resolveCurrentProfileId(supabase, userId);
    if (!profileId) {
      return { status: "ok", updatedCount: 0, unreadCount: 0 };
    }

    const rpcRes =
      typeof supabase.rpc === "function"
        ? await supabase.rpc("mark_all_notifications_read")
        : { data: null, error: { code: "PGRST202", message: "missing" } };

    if (!rpcRes.error) {
      const updated = Number(rpcRes.data ?? 0);
      return {
        status: "ok",
        updatedCount:
          Number.isFinite(updated) && updated > 0 ? Math.floor(updated) : 0,
        unreadCount: 0,
      };
    }

    // Fallback if migration RPC hasn't been applied yet (still strictly RLS-scoped).
    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("profile_id", profileId)
      .eq("is_read", false)
      .select("id");

    if (error) {
      console.error("[VEYRO] markAllNotificationsRead failed:", error.message);
      return { status: "error" };
    }

    return {
      status: "ok",
      updatedCount: Array.isArray(data) ? data.length : 0,
      unreadCount: 0,
    };
  } catch (error) {
    console.error("[VEYRO] markAllNotificationsRead threw:", error);
    return { status: "error" };
  }
}

/**
 * Best-effort subscriber fan-out on public video publish via SECURITY DEFINER
 * `notify_subscribers_on_video_publish(uuid)` RPC. Never throws so video uploads
 * always succeed even if notifications fail or migration isn't applied yet.
 */
export async function notifySubscribersOnPublish(
  videoId: string,
  existingClient?: Awaited<ReturnType<typeof createServerSupabaseClient>>,
): Promise<void> {
  const cleanId = videoId.trim();
  if (!isUuid(cleanId)) return;

  try {
    const supabase = existingClient ?? (await createServerSupabaseClient());
    if (typeof supabase.rpc !== "function") return;
    const { error } = await supabase.rpc("notify_subscribers_on_video_publish", {
      p_video_id: cleanId,
    });

    if (error) {
      if (error.code === "PGRST202" || error.code === "42883") {
        console.warn(
          "[VEYRO] notify_subscribers_on_video_publish RPC not found yet; skipping publish notifications.",
        );
        return;
      }
      console.warn("[VEYRO] Publish notification fan-out failed:", error.message);
    }
  } catch (error) {
    console.warn("[VEYRO] Publish notification fan-out threw:", error);
  }
}

/**
 * Best-effort channel update fan-out to unmuted subscribers via SECURITY DEFINER
 * `notify_subscribers_on_channel_update(uuid, text)` RPC (1h dedupe window).
 */
export async function notifySubscribersOnChannelUpdate(
  channelId: string,
  rawMessage: string,
): Promise<{ status: "ok" | "invalid" | "error" }> {
  const cleanId = channelId.trim();
  const cleanMessage = rawMessage.trim();
  if (!isUuid(cleanId) || cleanMessage.length < 1 || cleanMessage.length > 240) {
    return { status: "invalid" };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.rpc("notify_subscribers_on_channel_update", {
      p_channel_id: cleanId,
      p_message: cleanMessage,
    });

    if (error) {
      console.warn("[VEYRO] Channel update notification fan-out failed:", error.message);
      return { status: "error" };
    }
    return { status: "ok" };
  } catch (error) {
    console.warn("[VEYRO] Channel update notification fan-out threw:", error);
    return { status: "error" };
  }
}
