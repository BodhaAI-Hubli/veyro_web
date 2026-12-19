import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MAX_VIDEO_SIZE } from "@/lib/b2";
import {
  MAX_VIDEO_DIMENSION_PX,
  MIN_VIDEO_DIMENSION_PX,
  SHORT_MAX_SIZE_BYTES,
  validateShortEligibility,
} from "@/features/upload/video-metadata";

const MAX_FILE_SIZE = MAX_VIDEO_SIZE; // 100MB
const CREATOR_STORAGE_CAP_BYTES = 2 * 1024 * 1024 * 1024; // 2GB per-creator storage cap

const ALLOWED_MIME_TYPES = ["video/mp4"];

const ALLOWED_VISIBILITIES = ["private", "unlisted", "public"];

const ALLOWED_AUDIENCES = ["made_for_kids", "not_made_for_kids"];

function parseOptionalInt(value: unknown): number | null | "invalid" {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    return "invalid";
  }
  return value;
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate creator
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 },
      );
    }

    // 2. Read request data
    const body = await request.json();

    const title = typeof body.title === "string" ? body.title.trim() : "";

    const description =
      typeof body.description === "string" ? body.description.trim() : "";

    const category =
      typeof body.category === "string" ? body.category.trim() : "";

    const language =
      typeof body.language === "string" ? body.language.trim() : "";

    const originalFilename =
      typeof body.originalFilename === "string"
        ? body.originalFilename.trim()
        : "";

    const mimeType =
      typeof body.mimeType === "string"
        ? body.mimeType.trim().toLowerCase()
        : "";

    const fileSizeBytes = body.fileSizeBytes;
    const isShort = body.isShort === true;
    const parsedDuration = parseOptionalInt(body.durationSeconds);
    const parsedWidth = parseOptionalInt(body.width);
    const parsedHeight = parseOptionalInt(body.height);

    const audience = body.audience;
    const visibility = body.visibility;

    const tags = Array.isArray(body.tags)
      ? [
          ...new Set(
            body.tags
              .filter((tag: unknown): tag is string => typeof tag === "string")
              .map((tag: string) => tag.trim())
              .filter(Boolean),
          ),
        ]
      : [];

    // 3. Validate metadata
    if (!title || title.length > 100) {
      return NextResponse.json(
        {
          success: false,
          message: "Title is required (maximum 100 characters).",
        },
        { status: 400 },
      );
    }

    if (description.length > 5000) {
      return NextResponse.json(
        {
          success: false,
          message: "Description cannot exceed 5000 characters.",
        },
        { status: 400 },
      );
    }

    if (!category || category.length > 100) {
      return NextResponse.json(
        { success: false, message: "Invalid video category." },
        { status: 400 },
      );
    }

    if (!language || language.length > 50) {
      return NextResponse.json(
        { success: false, message: "Invalid video language." },
        { status: 400 },
      );
    }

    if (!originalFilename || originalFilename.length > 255) {
      return NextResponse.json(
        { success: false, message: "Invalid video filename." },
        { status: 400 },
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      return NextResponse.json(
        { success: false, message: "Unsupported video format." },
        { status: 400 },
      );
    }

    if (
      !Number.isSafeInteger(fileSizeBytes) ||
      fileSizeBytes <= 0 ||
      fileSizeBytes > MAX_FILE_SIZE
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid file size. Maximum is 100 MB." },
        { status: 400 },
      );
    }

    if (
      parsedDuration === "invalid" ||
      parsedWidth === "invalid" ||
      parsedHeight === "invalid"
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid video duration or dimensions." },
        { status: 400 },
      );
    }

    if (
      parsedDuration !== null &&
      (parsedDuration < 1 || parsedDuration > 86_400)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid video duration." },
        { status: 400 },
      );
    }

    if (
      (parsedWidth !== null &&
        (parsedWidth < MIN_VIDEO_DIMENSION_PX ||
          parsedWidth > MAX_VIDEO_DIMENSION_PX)) ||
      (parsedHeight !== null &&
        (parsedHeight < MIN_VIDEO_DIMENSION_PX ||
          parsedHeight > MAX_VIDEO_DIMENSION_PX))
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Video width and height must be between 1 and 8192 pixels.",
        },
        { status: 400 },
      );
    }

    if (isShort) {
      if (fileSizeBytes > SHORT_MAX_SIZE_BYTES) {
        return NextResponse.json(
          { success: false, message: "Shorts cannot exceed 50 MB." },
          { status: 400 },
        );
      }

      const shortCheck = validateShortEligibility({
        fileSizeBytes,
        mimeType,
        durationSeconds: parsedDuration,
        width: parsedWidth,
        height: parsedHeight,
      });

      if (!shortCheck.ok) {
        return NextResponse.json(
          { success: false, message: shortCheck.message },
          { status: 400 },
        );
      }
    }

    if (!ALLOWED_AUDIENCES.includes(audience)) {
      return NextResponse.json(
        { success: false, message: "Please select a valid audience setting." },
        { status: 400 },
      );
    }

    if (!ALLOWED_VISIBILITIES.includes(visibility)) {
      return NextResponse.json(
        { success: false, message: "Invalid video visibility." },
        { status: 400 },
      );
    }

    if (tags.length > 30 || tags.some((tag) => typeof tag === "string" && tag.length > 50)) {
      return NextResponse.json(
        {
          success: false,
          message: "Maximum 30 tags, with 50 characters per tag.",
        },
        { status: 400 },
      );
    }

    // 4. Connect to Supabase using Clerk token
    const supabase = await createServerSupabaseClient();

    // 5. Find creator profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("[VEYRO] Profile lookup failed:", profileError);

      return NextResponse.json(
        { success: false, message: "Could not verify creator profile." },
        { status: 500 },
      );
    }

    if (!profile) {
      return NextResponse.json(
        { success: false, message: "Creator profile not found." },
        { status: 404 },
      );
    }

    // 6. Find creator channel
    const { data: channel, error: channelError } = await supabase
      .from("channels")
      .select("id")
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (channelError) {
      console.error("[VEYRO] Channel lookup failed:", channelError);

      return NextResponse.json(
        { success: false, message: "Could not verify creator channel." },
        { status: 500 },
      );
    }

    if (!channel) {
      return NextResponse.json(
        {
          success: false,
          message: "Create your VEYRO channel before uploading.",
        },
        { status: 409 },
      );
    }

    // 6b. Enforce per-creator 2GB storage cap
    const { data: creatorVideos, error: storageError } = await supabase
      .from("videos")
      .select("file_size_bytes")
      .eq("profile_id", profile.id)
      .neq("status", "failed");

    if (storageError) {
      console.error("[VEYRO] Storage calculation failed:", storageError);
      return NextResponse.json(
        { success: false, message: "Could not verify storage usage." },
        { status: 500 },
      );
    }

    const currentStorageUsed = (creatorVideos ?? []).reduce(
      (total, v) => total + (Number(v.file_size_bytes) || 0),
      0,
    );

    if (currentStorageUsed + fileSizeBytes > CREATOR_STORAGE_CAP_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "Creator storage cap of 2 GB reached. Delete existing videos to free up space.",
        },
        { status: 403 },
      );
    }

    // 7. Generate unique storage key
    const storageKey = `videos/${profile.id}/${randomUUID()}`;

    // 8. Create video draft with all metadata
    const { data: video, error: insertError } = await supabase
      .from("videos")
      .insert({
        profile_id: profile.id,
        channel_id: channel.id,
        title,
        description,
        category,
        language,
        tags,
        audience,
        visibility,
        storage_key: storageKey,
        original_filename: originalFilename,
        mime_type: mimeType,
        file_size_bytes: fileSizeBytes,
        is_short: isShort,
        duration_seconds: parsedDuration,
        width: parsedWidth,
        height: parsedHeight,
        status: "draft",
      })
      .select("id, title, status, visibility, storage_key")
      .single();

    if (insertError) {
      console.error("[VEYRO] Video draft creation failed:", insertError);

      return NextResponse.json(
        {
          success: false,
          message: "Could not create video draft.",
          code: insertError.code,
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Video draft created successfully.",
        video,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[VEYRO] Upload initialization error:", error);

    return NextResponse.json(
      { success: false, message: "Internal server error." },
      { status: 500 },
    );
  }
}
