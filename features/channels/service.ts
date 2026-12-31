import { cacheLife, cacheTag, revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import {
  LAUNCH_CITY,
  getCreatorCategoryBySlug,
  getLocalAreaBySlug,
  normalizeAreaInput,
  normalizeCategorySlugInput,
} from "@/config/hubli-dharwad";
import { normalizeRegionInput } from "@/config/regions";
import { publicSupabase } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isUuid, type PublicVideoRow, type VideoQueryResult } from "@/features/videos";
import {
  PUBLIC_VIDEO_FEED_SELECT,
  hydrateFeedRows,
} from "@/features/videos/service";
import type {
  Channel,
  ChannelDefaults,
  CreatorDirectoryItem,
  CreatorsDirectoryResult,
  UpdateChannelDefaultsResult,
  UpdateChannelRegionResult,
} from "./types";
import { resolveChannelImageUrl, resolveChannelImages } from "./image-url";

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
      "id, profile_id, channel_name, handle, description, avatar_url, banner_url, avatar_storage_key, banner_storage_key, subscriber_count, region, area, primary_category, is_verified_local, featured_video_id, created_at",
    )
    .eq("handle", normalized)
    .maybeSingle();

  if (error) {
    if (error.code === "42703") {
      // Fallback 1: tolerate missing 20261229 columns while keeping 20261228 columns.
      const fallback20261228 = await publicSupabase
        .from("channels")
        .select(
          "id, profile_id, channel_name, handle, description, avatar_url, banner_url, subscriber_count, region, area, primary_category, is_verified_local, created_at",
        )
        .eq("handle", normalized)
        .maybeSingle();

      if (!fallback20261228.error) {
        if (!fallback20261228.data) return null;
        return resolveChannelImages(fallback20261228.data as Channel);
      }

      if (fallback20261228.error.code === "42703") {
        // Fallback 2: tolerate missing 20261228 columns too (area, primary_category, is_verified_local).
        const baseFallback = await publicSupabase
          .from("channels")
          .select(
            "id, profile_id, channel_name, handle, description, avatar_url, banner_url, subscriber_count, region, created_at",
          )
          .eq("handle", normalized)
          .maybeSingle();

        if (baseFallback.error) {
          console.error("VEYRO channel lookup failed:", baseFallback.error.message);
          return null;
        }

        if (!baseFallback.data) return null;
        return resolveChannelImages({
          ...(baseFallback.data as Channel),
          area: null,
          primary_category: null,
          is_verified_local: false,
        });
      }

      console.error("VEYRO channel lookup failed:", fallback20261228.error.message);
      return null;
    }

    console.error("VEYRO channel lookup failed:", error.message);
    return null;
  }

  if (!data) return null;
  return resolveChannelImages(data as Channel);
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
 * Return the signed-in creator's default region, Hubli-Dharwad area, and
 * primary category. Gracefully returns null for area/primary_category if the
 * local-first migration has not yet been applied.
 */
export async function getMyChannelDefaults(): Promise<ChannelDefaults> {
  const empty: ChannelDefaults = {
    region: null,
    area: null,
    primary_category: null,
  };

  const { userId } = await auth();
  if (!userId) return empty;

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    const profileId = (profile as { id?: string } | null)?.id ?? null;
    if (!profileId) return empty;

    const { data: channel, error } = await supabase
      .from("channels")
      .select("region, area, primary_category")
      .eq("profile_id", profileId)
      .maybeSingle();

    if (error && error.code === "42703") {
      const { data: baseChannel } = await supabase
        .from("channels")
        .select("region")
        .eq("profile_id", profileId)
        .maybeSingle();

      const rawRegion =
        (baseChannel as { region?: string | null } | null)?.region ?? null;
      const normalizedRegion = normalizeRegionInput(rawRegion);
      return {
        region: normalizedRegion.ok ? normalizedRegion.region : null,
        area: null,
        primary_category: null,
      };
    }

    const row = channel as {
      region?: string | null;
      area?: string | null;
      primary_category?: string | null;
    } | null;

    const normalizedRegion = normalizeRegionInput(row?.region ?? null);
    const normalizedArea = normalizeAreaInput(row?.area ?? null);
    const normalizedCategory = normalizeCategorySlugInput(
      row?.primary_category ?? null,
    );

    return {
      region: normalizedRegion.ok ? normalizedRegion.region : null,
      area: normalizedArea.ok ? normalizedArea.area : null,
      primary_category: normalizedCategory.ok
        ? normalizedCategory.category
        : null,
    };
  } catch {
    return empty;
  }
}

/**
 * Return the signed-in creator's default channel district (`channels.region`),
 * or null when unauthenticated or unset.
 */
export async function getMyChannelDefaultRegion(): Promise<string | null> {
  const defaults = await getMyChannelDefaults();
  return defaults.region;
}

/**
 * Update the signed-in creator's editable local channel defaults
 * (`region`, `area`, `primary_category`). Never writes admin-only fields.
 */
export async function updateChannelDefaults(
  rawInput: unknown,
): Promise<UpdateChannelDefaultsResult> {
  if (typeof rawInput !== "object" || rawInput === null || Array.isArray(rawInput)) {
    return { status: "invalid", message: "Invalid channel defaults payload." };
  }

  const input = rawInput as Record<string, unknown>;

  if (
    Object.prototype.hasOwnProperty.call(input, "avatar_url") ||
    Object.prototype.hasOwnProperty.call(input, "banner_url") ||
    Object.prototype.hasOwnProperty.call(input, "avatar_storage_key") ||
    Object.prototype.hasOwnProperty.call(input, "banner_storage_key")
  ) {
    return {
      status: "invalid",
      message: "Channel images must be uploaded through the image uploader.",
    };
  }

  const regionResult =
    input.region !== undefined
      ? normalizeRegionInput(input.region)
      : ({ ok: true, region: LAUNCH_CITY.slug } as const);
  if (!regionResult.ok) {
    return { status: "invalid", message: regionResult.message };
  }

  const areaResult =
    input.area !== undefined
      ? normalizeAreaInput(input.area)
      : ({ ok: true, area: null } as const);
  if (!areaResult.ok) {
    return { status: "invalid", message: areaResult.message };
  }

  const categoryResult =
    input.primary_category !== undefined
      ? normalizeCategorySlugInput(input.primary_category)
      : ({ ok: true, category: null } as const);
  if (!categoryResult.ok) {
    return { status: "invalid", message: categoryResult.message };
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
        message: "Create a channel before updating channel defaults.",
      };
    }

    const updatePayload: {
      region?: string | null;
      area?: string | null;
      primary_category?: string | null;
    } = {};

    if (input.region !== undefined) {
      updatePayload.region = regionResult.region;
    } else if (!typedChannel.region) {
      updatePayload.region = LAUNCH_CITY.slug;
    }
    if (input.area !== undefined) {
      updatePayload.area = areaResult.area;
    }
    if (input.primary_category !== undefined) {
      updatePayload.primary_category = categoryResult.category;
    }

    const { error: updateError } = await supabase
      .from("channels")
      .update(updatePayload)
      .eq("id", typedChannel.id)
      .eq("profile_id", profileId);

    if (updateError) {
      if (updateError.code === "42703") {
        return {
          status: "error",
          message:
            "Apply the latest Hubli-Dharwad database migration before saving channel area and category.",
        };
      }
      console.error("[VEYRO] Channel defaults update failed:", updateError.message);
      return {
        status: "error",
        message: "Could not save your channel defaults.",
      };
    }

    revalidatePath("/studio");
    revalidatePath("/studio/upload");
    revalidatePath("/creators");
    revalidatePath("/explore");
    revalidatePath("/local");
    revalidateTag("public-channels", { expire: 0 });
    revalidateTag("creators", { expire: 0 });
    revalidateTag("public-videos", { expire: 0 });
    if (typedChannel.handle) {
      revalidatePath(`/channel/${typedChannel.handle}`);
      revalidateTag(`channel-${typedChannel.handle}`, { expire: 0 });
    }

    return {
      status: "ok",
      channelId: typedChannel.id,
      region:
        input.region !== undefined
          ? regionResult.region
          : (typedChannel.region ?? LAUNCH_CITY.slug),
      area: areaResult.area,
      primary_category: categoryResult.category,
    };
  } catch (error) {
    console.error("[VEYRO] Channel defaults update threw:", error);
    return {
      status: "error",
      message: "Could not save your channel defaults.",
    };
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

interface RawDirectoryChannelRow {
  id: string;
  channel_name: string;
  handle: string;
  description: string | null;
  avatar_url: string | null;
  avatar_storage_key?: string | null;
  subscriber_count: number | null;
  area?: string | null;
  primary_category?: string | null;
  is_verified_local?: boolean | null;
  is_featured?: boolean | null;
  featured_note?: string | null;
}

const CREATORS_BASE_SELECT =
  "id, channel_name, handle, description, avatar_url, subscriber_count";

const CREATORS_20261228_SELECT =
  `${CREATORS_BASE_SELECT}, area, primary_category, is_verified_local, is_featured, featured_note`;

const CREATORS_FULL_SELECT =
  `${CREATORS_20261228_SELECT}, avatar_storage_key`;

async function countReadyPublicVideosByChannel(
  channelIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (channelIds.length === 0) return counts;

  const { data, error } = await publicSupabase
    .from("videos")
    .select("channel_id")
    .eq("status", "ready")
    .eq("visibility", "public")
    .in("channel_id", channelIds);

  if (error || !data) return counts;

  for (const row of data as Array<{ channel_id: string | null }>) {
    if (!row.channel_id) continue;
    counts.set(row.channel_id, (counts.get(row.channel_id) ?? 0) + 1);
  }
  return counts;
}

function toCreatorDirectoryItem(
  row: RawDirectoryChannelRow,
  videoCounts: Map<string, number>,
  curationAvailable: boolean,
): CreatorDirectoryItem {
  const isFeatured = curationAvailable && row.is_featured === true;
  const featuredNote =
    isFeatured && typeof row.featured_note === "string" && row.featured_note.trim()
      ? row.featured_note.trim()
      : null;

  return {
    id: row.id,
    channel_name: row.channel_name,
    handle: row.handle,
    description: row.description ?? null,
    avatar_url: resolveChannelImageUrl(row.avatar_storage_key, row.avatar_url),
    subscriber_count:
      typeof row.subscriber_count === "number" &&
      Number.isFinite(row.subscriber_count)
        ? Math.max(0, Math.floor(row.subscriber_count))
        : 0,
    area: curationAvailable ? (row.area ?? null) : null,
    primary_category: curationAvailable ? (row.primary_category ?? null) : null,
    is_verified_local: curationAvailable && row.is_verified_local === true,
    is_featured: isFeatured,
    featured_note: featuredNote,
    readyVideoCount: videoCounts.get(row.id) ?? 0,
  };
}

/**
 * Fetch the public Hubli-Dharwad creators directory (`/creators`), optionally
 * filtered by area and/or primary category slug.
 *
 * Gracefully falls back on Postgres `42703` if the local-first migration has
 * not yet been applied, leaving all verification/featured flags strictly `false`.
 */
export async function getCreatorsDirectory(options?: {
  areaSlug?: string | null;
  categorySlug?: string | null;
}): Promise<CreatorsDirectoryResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public-channels", "creators");

  const area = getLocalAreaBySlug(options?.areaSlug);
  const category = getCreatorCategoryBySlug(options?.categorySlug);

  let query = publicSupabase
    .from("channels")
    .select(CREATORS_FULL_SELECT)
    .order("is_featured", { ascending: false })
    .order("subscriber_count", { ascending: false })
    .order("channel_name", { ascending: true })
    .limit(60);

  if (area) {
    query = query.eq("area", area.slug);
  }
  if (category) {
    query = query.eq("primary_category", category.slug);
  }

  const { data, error } = await query;

  if (error) {
    if (error.code === "42703") {
      // Fallback 1: tolerate missing avatar_storage_key (20261229) while keeping 20261228 curation.
      let fallback20261228Query = publicSupabase
        .from("channels")
        .select(CREATORS_20261228_SELECT)
        .order("is_featured", { ascending: false })
        .order("subscriber_count", { ascending: false })
        .order("channel_name", { ascending: true })
        .limit(60);

      if (area) {
        fallback20261228Query = fallback20261228Query.eq("area", area.slug);
      }
      if (category) {
        fallback20261228Query = fallback20261228Query.eq(
          "primary_category",
          category.slug,
        );
      }

      const fallback20261228 = await fallback20261228Query;
      if (!fallback20261228.error) {
        const rows = (fallback20261228.data ?? []) as RawDirectoryChannelRow[];
        const counts = await countReadyPublicVideosByChannel(
          rows.map((r) => r.id),
        );
        const creators = rows.map((row) =>
          toCreatorDirectoryItem(row, counts, true),
        );
        const featured =
          !area && !category ? creators.filter((item) => item.is_featured) : [];
        return {
          creators,
          featured,
          loadError: false,
          curationUnavailable: false,
        };
      }

      if (area || category) {
        return {
          creators: [],
          featured: [],
          loadError: false,
          curationUnavailable: true,
        };
      }

      const fallback = await publicSupabase
        .from("channels")
        .select(CREATORS_BASE_SELECT)
        .order("subscriber_count", { ascending: false })
        .order("channel_name", { ascending: true })
        .limit(60);

      if (fallback.error) {
        console.error(
          "[VEYRO] Creators directory fallback query failed:",
          fallback.error.message,
        );
        return {
          creators: [],
          featured: [],
          loadError: true,
          curationUnavailable: true,
        };
      }

      const rows = (fallback.data ?? []) as RawDirectoryChannelRow[];
      const counts = await countReadyPublicVideosByChannel(rows.map((r) => r.id));
      const creators = rows.map((row) =>
        toCreatorDirectoryItem(row, counts, false),
      );

      return {
        creators,
        featured: [],
        loadError: false,
        curationUnavailable: true,
      };
    }

    console.error("[VEYRO] Creators directory query failed:", error.message);
    return {
      creators: [],
      featured: [],
      loadError: true,
      curationUnavailable: false,
    };
  }

  const rows = (data ?? []) as RawDirectoryChannelRow[];
  const counts = await countReadyPublicVideosByChannel(rows.map((r) => r.id));
  const creators = rows.map((row) => toCreatorDirectoryItem(row, counts, true));
  const featured =
    !area && !category ? creators.filter((item) => item.is_featured) : [];

  return {
    creators,
    featured,
    loadError: false,
    curationUnavailable: false,
  };
}
