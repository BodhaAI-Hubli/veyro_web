import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  CHANNEL_IMAGE_CACHE_CONTROL,
  buildPendingChannelImageKey,
  createChannelImageUploadUrl,
  getMaxChannelImageSize,
  isAllowedThumbnailType,
  normalizeMimeType,
  type ChannelImageKind,
} from "@/lib/b2";
import { checkChannelImageRateLimit } from "@/features/channels/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function parseKind(raw: unknown): ChannelImageKind | null {
  if (raw === "avatar" || raw === "banner") return raw;
  return null;
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Authentication required." },
      { status: 401 },
    );
  }

  const rate = checkChannelImageRateLimit(userId);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: rate.message },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { success: false, error: "Invalid image upload request." },
      { status: 400 },
    );
  }

  const record = body as Record<string, unknown>;
  const kind = parseKind(record.kind);
  if (!kind) {
    return NextResponse.json(
      { success: false, error: "Image kind must be avatar or banner." },
      { status: 400 },
    );
  }

  const mimeType =
    typeof record.mimeType === "string"
      ? normalizeMimeType(record.mimeType)
      : "";
  if (!isAllowedThumbnailType(mimeType)) {
    return NextResponse.json(
      {
        success: false,
        error: "Unsupported image format. Use JPEG, PNG, or WebP.",
      },
      { status: 400 },
    );
  }

  const maxBytes = getMaxChannelImageSize(kind);
  const fileSizeBytes = record.fileSizeBytes;
  if (
    typeof fileSizeBytes !== "number" ||
    !Number.isSafeInteger(fileSizeBytes) ||
    fileSizeBytes <= 0 ||
    fileSizeBytes > maxBytes
  ) {
    return NextResponse.json(
      {
        success: false,
        error: `Invalid image size. Maximum for ${kind} is ${maxBytes / (1024 * 1024)} MB.`,
      },
      { status: 400 },
    );
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { success: false, error: "Creator profile not found." },
        { status: 403 },
      );
    }

    const { data: channel, error: channelError } = await supabase
      .from("channels")
      .select("id")
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (channelError || !channel) {
      return NextResponse.json(
        { success: false, error: "Create your channel before uploading images." },
        { status: 404 },
      );
    }

    const storageKey = buildPendingChannelImageKey(
      profile.id,
      kind,
      randomUUID(),
      mimeType,
    );

    const uploadUrl = await createChannelImageUploadUrl(
      storageKey,
      mimeType,
      fileSizeBytes,
    );

    return NextResponse.json({
      success: true,
      uploadUrl,
      storageKey,
      contentType: mimeType,
      cacheControl: CHANNEL_IMAGE_CACHE_CONTROL,
      expiresIn: 600,
    });
  } catch (error) {
    console.error("[VEYRO] Channel image upload signing failed:", error);
    return NextResponse.json(
      { success: false, error: "Could not authorize image upload." },
      { status: 500 },
    );
  }
}
