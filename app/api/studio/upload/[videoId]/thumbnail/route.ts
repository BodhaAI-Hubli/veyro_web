import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  MAX_THUMBNAIL_SIZE,
  buildPendingThumbnailKey,
  createThumbnailUploadUrl,
  isAllowedThumbnailType,
  normalizeMimeType,
} from "@/lib/b2";

type RouteContext = {
  params: Promise<{ videoId: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CREATOR_STORAGE_CAP_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

export async function POST(request: Request, { params }: RouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Authentication required." },
      { status: 401 },
    );
  }

  const { videoId } = await params;

  if (!UUID_PATTERN.test(videoId)) {
    return NextResponse.json(
      { success: false, error: "Invalid video ID." },
      { status: 400 },
    );
  }

  try {
    const body: unknown = await request.json();

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid thumbnail request." },
        { status: 400 },
      );
    }

    const rawMimeType =
      "mimeType" in body && typeof body.mimeType === "string"
        ? normalizeMimeType(body.mimeType)
        : "";
    const fileSizeBytes =
      "fileSizeBytes" in body ? body.fileSizeBytes : undefined;

    if (!isAllowedThumbnailType(rawMimeType)) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported thumbnail format. Use JPG, PNG, or WebP.",
        },
        { status: 400 },
      );
    }

    if (
      typeof fileSizeBytes !== "number" ||
      !Number.isSafeInteger(fileSizeBytes) ||
      fileSizeBytes <= 0 ||
      fileSizeBytes > MAX_THUMBNAIL_SIZE
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid thumbnail size. Maximum is 2 MB.",
        },
        { status: 400 },
      );
    }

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

    const { data: video, error: videoError } = await supabase
      .from("videos")
      .select("id, profile_id, status")
      .eq("id", videoId)
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (videoError || !video) {
      return NextResponse.json(
        { success: false, error: "Video not found or access denied." },
        { status: 404 },
      );
    }

    if (video.status !== "draft") {
      return NextResponse.json(
        {
          success: false,
          error: "Thumbnails can only be attached to draft uploads.",
        },
        { status: 409 },
      );
    }

    const { data: creatorVideos, error: storageError } = await supabase
      .from("videos")
      .select("file_size_bytes")
      .eq("profile_id", profile.id)
      .neq("status", "failed");

    if (storageError) {
      console.error("[VEYRO] Thumbnail storage cap check failed:", storageError);
      return NextResponse.json(
        { success: false, error: "Could not verify storage usage." },
        { status: 500 },
      );
    }

    const currentStorageUsed = (creatorVideos ?? []).reduce(
      (total, item) => total + (Number(item.file_size_bytes) || 0),
      0,
    );

    if (currentStorageUsed + fileSizeBytes > CREATOR_STORAGE_CAP_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "Creator storage cap of 2 GB reached.",
        },
        { status: 403 },
      );
    }

    const thumbnailStorageKey = buildPendingThumbnailKey(
      profile.id,
      video.id,
      randomUUID(),
      rawMimeType,
    );

    const uploadUrl = await createThumbnailUploadUrl(
      thumbnailStorageKey,
      rawMimeType,
    );

    return NextResponse.json({
      success: true,
      uploadUrl,
      thumbnailStorageKey,
      contentType: rawMimeType,
      expiresIn: 600,
    });
  } catch (error) {
    console.error("[VEYRO] Thumbnail upload signing failed:", error);
    return NextResponse.json(
      { success: false, error: "Could not authorize thumbnail upload." },
      { status: 500 },
    );
  }
}
