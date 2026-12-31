import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import {
  LAUNCH_CITY,
  normalizeAreaInput,
  normalizeCategorySlugInput,
} from "@/config/hubli-dharwad";
import { isUuid } from "@/features/videos/utils";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveChannelImages } from "./image-url";

export const CHANNEL_HANDLE_PATTERN = /^[a-z0-9._-]{3,30}$/;
export const MAX_CHANNEL_NAME_LENGTH = 100;
export const MAX_CHANNEL_DESCRIPTION_LENGTH = 1000;

export interface FeaturedVideoOption {
  id: string;
  title: string;
  isShort: boolean;
}

export interface ChannelCustomizationData {
  status: "ok" | "unauthenticated" | "no_channel" | "error";
  channel: {
    id: string;
    channel_name: string;
    handle: string;
    description: string;
    avatar_url: string | null;
    banner_url: string | null;
    area: string | null;
    primary_category: string | null;
    featured_video_id: string | null;
    is_verified_local: boolean;
  } | null;
  readyPublicVideos: FeaturedVideoOption[];
}

export function validateChannelHandle(
  raw: unknown,
): { ok: true; handle: string } | { ok: false; message: string } {
  if (typeof raw !== "string") {
    return { ok: false, message: "Handle must be text." };
  }
  const normalized = raw.trim().replace(/^@+/, "").toLowerCase();
  if (!CHANNEL_HANDLE_PATTERN.test(normalized)) {
    return {
      ok: false,
      message:
        "Handle must be 3–30 characters: lowercase letters, numbers, dots, underscores, or hyphens.",
    };
  }
  return { ok: true, handle: normalized };
}

const FORBIDDEN_CUSTOMIZATION_KEYS = [
  "id",
  "profile_id",
  "created_at",
  "updated_at",
  "subscriber_count",
  "is_verified_local",
  "is_featured",
  "featured_note",
  "avatar_url",
  "banner_url",
  "avatar_storage_key",
  "banner_storage_key",
] as const;

export function validateCustomizationInput(raw: unknown):
  | {
      ok: true;
      data: {
        channel_name: string;
        handle: string;
        description: string | null;
        area: string | null;
        primary_category: string | null;
        featured_video_id: string | null;
      };
    }
  | { ok: false; message: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, message: "Invalid customization payload." };
  }

  const record = raw as Record<string, unknown>;

  for (const key of FORBIDDEN_CUSTOMIZATION_KEYS) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      return {
        ok: false,
        message: `Field "${key}" cannot be updated through channel customization.`,
      };
    }
  }

  const channelName =
    typeof record.channel_name === "string" ? record.channel_name.trim() : "";
  if (channelName.length < 1 || channelName.length > MAX_CHANNEL_NAME_LENGTH) {
    return {
      ok: false,
      message: `Channel name must be between 1 and ${MAX_CHANNEL_NAME_LENGTH} characters.`,
    };
  }

  const handleCheck = validateChannelHandle(record.handle);
  if (!handleCheck.ok) return handleCheck;

  const rawDescription =
    typeof record.description === "string"
      ? record.description.trim()
      : record.description === null || record.description === undefined
        ? ""
        : null;
  if (
    rawDescription === null ||
    rawDescription.length > MAX_CHANNEL_DESCRIPTION_LENGTH
  ) {
    return {
      ok: false,
      message: `Description must be ${MAX_CHANNEL_DESCRIPTION_LENGTH} characters or less.`,
    };
  }

  const areaResult = normalizeAreaInput(record.area);
  if (!areaResult.ok) return areaResult;

  const categoryResult = normalizeCategorySlugInput(record.primary_category);
  if (!categoryResult.ok) return categoryResult;

  let featuredVideoId: string | null = null;
  if (
    record.featured_video_id !== undefined &&
    record.featured_video_id !== null &&
    record.featured_video_id !== ""
  ) {
    if (
      typeof record.featured_video_id !== "string" ||
      !isUuid(record.featured_video_id)
    ) {
      return { ok: false, message: "Invalid featured video selection." };
    }
    featuredVideoId = record.featured_video_id.trim();
  }

  return {
    ok: true,
    data: {
      channel_name: channelName,
      handle: handleCheck.handle,
      description: rawDescription || null,
      area: areaResult.area,
      primary_category: categoryResult.category,
      featured_video_id: featuredVideoId,
    },
  };
}

export async function getMyChannelCustomizationData(): Promise<ChannelCustomizationData> {
  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", channel: null, readyPublicVideos: [] };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return { status: "no_channel", channel: null, readyPublicVideos: [] };
    }

    const fullRes = await supabase
      .from("channels")
      .select(
        "id, channel_name, handle, description, avatar_url, banner_url, avatar_storage_key, banner_storage_key, area, primary_category, featured_video_id, is_verified_local",
      )
      .eq("profile_id", profileId)
      .maybeSingle();

    let rawChannel: unknown = fullRes.data;
    if (fullRes.error?.code === "42703") {
      // Fallback 1: tolerate missing 20261229 columns while keeping 20261228 columns.
      const fallback20261228 = await supabase
        .from("channels")
        .select(
          "id, channel_name, handle, description, avatar_url, banner_url, area, primary_category, is_verified_local",
        )
        .eq("profile_id", profileId)
        .maybeSingle();

      if (!fallback20261228.error) {
        rawChannel = fallback20261228.data;
      } else if (fallback20261228.error.code === "42703") {
        // Fallback 2: tolerate missing 20261228 columns too.
        const baseFallback = await supabase
          .from("channels")
          .select("id, channel_name, handle, description, avatar_url, banner_url")
          .eq("profile_id", profileId)
          .maybeSingle();
        rawChannel = baseFallback.data;
      }
    }

    if (!rawChannel) {
      return { status: "no_channel", channel: null, readyPublicVideos: [] };
    }

    const ch = rawChannel as {
      id: string;
      channel_name: string;
      handle: string;
      description?: string | null;
      avatar_url?: string | null;
      banner_url?: string | null;
      avatar_storage_key?: string | null;
      banner_storage_key?: string | null;
      area?: string | null;
      primary_category?: string | null;
      featured_video_id?: string | null;
      is_verified_local?: boolean | null;
    };

    const [resolvedImages, videosRes] = await Promise.all([
      resolveChannelImages(ch),
      supabase
        .from("videos")
        .select("id, title, is_short")
        .eq("channel_id", ch.id)
        .eq("status", "ready")
        .eq("visibility", "public")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    const readyPublicVideos: FeaturedVideoOption[] = (
      (videosRes.data ?? []) as Array<{
        id: string;
        title: string;
        is_short?: boolean | null;
      }>
    ).map((v) => ({
      id: v.id,
      title: v.title,
      isShort: Boolean(v.is_short),
    }));

    return {
      status: "ok",
      channel: {
        id: ch.id,
        channel_name: ch.channel_name,
        handle: ch.handle,
        description: ch.description ?? "",
        avatar_url: resolvedImages.avatar_url,
        banner_url: resolvedImages.banner_url,
        area: ch.area ?? null,
        primary_category: ch.primary_category ?? null,
        featured_video_id: ch.featured_video_id ?? null,
        is_verified_local: ch.is_verified_local === true,
      },
      readyPublicVideos,
    };
  } catch (error) {
    console.error("[VEYRO] getMyChannelCustomizationData failed:", error);
    return { status: "error", channel: null, readyPublicVideos: [] };
  }
}

export async function updateChannelCustomization(rawInput: unknown): Promise<
  | {
      status: "ok";
      channel: {
        id: string;
        channel_name: string;
        handle: string;
        description: string;
        area: string | null;
        primary_category: string | null;
        featured_video_id: string | null;
      };
    }
  | {
      status: "unauthenticated" | "no_channel" | "invalid" | "conflict" | "error";
      message: string;
    }
> {
  const validated = validateCustomizationInput(rawInput);
  if (!validated.ok) {
    return { status: "invalid", message: validated.message };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Sign in to edit your channel." };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return { status: "no_channel", message: "Complete onboarding first." };
    }

    const { data: existing } = await supabase
      .from("channels")
      .select("id, handle")
      .eq("profile_id", profileId)
      .maybeSingle();

    const typedExisting = existing as { id?: string; handle?: string } | null;
    if (!typedExisting?.id) {
      return { status: "no_channel", message: "Create a channel first." };
    }

    // Explicit allowlist matching column-level UPDATE grant on public.channels.
    const updatePayload = {
      channel_name: validated.data.channel_name,
      handle: validated.data.handle,
      description: validated.data.description,
      area: validated.data.area,
      primary_category: validated.data.primary_category,
      featured_video_id: validated.data.featured_video_id,
      region: LAUNCH_CITY.slug,
    };

    const { error: updateError } = await supabase
      .from("channels")
      .update(updatePayload)
      .eq("id", typedExisting.id)
      .eq("profile_id", profileId);

    if (updateError) {
      if (updateError.code === "23505") {
        return {
          status: "conflict",
          message: "That handle is already taken. Please choose another.",
        };
      }
      if (updateError.code === "23514") {
        return {
          status: "invalid",
          message:
            "Featured video must be a ready, public video belonging to your channel.",
        };
      }
      if (updateError.code === "42703") {
        return {
          status: "error",
          message:
            "Apply the latest channel migration before saving featured video settings.",
        };
      }
      console.error("[VEYRO] Channel customization update failed:", updateError.message);
      return { status: "error", message: "Could not save channel changes." };
    }

    revalidateTag("public-channels", { expire: 0 });
    revalidateTag("creators", { expire: 0 });
    revalidateTag("public-videos", { expire: 0 });
    if (typedExisting.handle) {
      revalidateTag(`channel-${typedExisting.handle}`, { expire: 0 });
      revalidatePath(`/channel/${typedExisting.handle}`);
    }
    revalidateTag(`channel-${validated.data.handle}`, { expire: 0 });
    revalidatePath(`/channel/${validated.data.handle}`);
    revalidatePath("/creators");
    revalidatePath("/studio");
    revalidatePath("/studio/customization");
    revalidatePath("/studio/upload");

    return {
      status: "ok",
      channel: {
        id: typedExisting.id,
        channel_name: validated.data.channel_name,
        handle: validated.data.handle,
        description: validated.data.description ?? "",
        area: validated.data.area,
        primary_category: validated.data.primary_category,
        featured_video_id: validated.data.featured_video_id,
      },
    };
  } catch (error) {
    console.error("[VEYRO] updateChannelCustomization threw:", error);
    return { status: "error", message: "Could not save channel changes." };
  }
}

export async function checkStudioHandleAvailable(rawHandle: unknown): Promise<{
  ok: boolean;
  available: boolean;
  message?: string;
}> {
  const checked = validateChannelHandle(rawHandle);
  if (!checked.ok) {
    return { ok: false, available: false, message: checked.message };
  }

  const { userId } = await auth();
  if (!userId) {
    return { ok: false, available: false, message: "Sign in required." };
  }

  const supabase = await createServerSupabaseClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("clerk_user_id", userId)
    .maybeSingle();

  const profileId = (profile as { id?: string } | null)?.id;
  const { data: match } = await supabase
    .from("channels")
    .select("id, profile_id")
    .eq("handle", checked.handle)
    .maybeSingle();

  const typedMatch = match as { id?: string; profile_id?: string } | null;
  if (!typedMatch?.id || (profileId && typedMatch.profile_id === profileId)) {
    return { ok: true, available: true };
  }
  return { ok: true, available: false };
}
