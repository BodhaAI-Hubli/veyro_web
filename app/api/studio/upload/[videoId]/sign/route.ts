import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createVideoUploadUrl } from "@/lib/b2";

const MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024;

const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

type RouteContext = {
  params: Promise<{
    videoId: string;
  }>;
};

export async function POST(_request: Request, { params }: RouteContext) {
  try {
    // 1. Authenticate creator
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 },
      );
    }

    // 2. Validate video ID
    const { videoId } = await params;

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(videoId)) {
      return NextResponse.json(
        { success: false, message: "Invalid video ID." },
        { status: 400 },
      );
    }

    // 3. Connect to Supabase using Clerk token
    const supabase = await createServerSupabaseClient();

    // 4. Find creator profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { success: false, message: "Creator profile not found." },
        { status: 404 },
      );
    }

    // 5. Find video draft owned by this creator
    const { data: video, error: videoError } = await supabase
      .from("videos")
      .select(
        "id, profile_id, channel_id, storage_key, mime_type, file_size_bytes, status",
      )
      .eq("id", videoId)
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (videoError) {
      console.error("Video lookup failed:", videoError);

      return NextResponse.json(
        { success: false, message: "Could not verify video ownership." },
        { status: 500 },
      );
    }

    if (!video) {
      return NextResponse.json(
        { success: false, message: "Video draft not found." },
        { status: 404 },
      );
    }

    // 6. Only allow drafts to receive upload URLs
    if (video.status !== "draft") {
      return NextResponse.json(
        {
          success: false,
          message: "This video is not available for a new upload.",
        },
        { status: 409 },
      );
    }

    // 7. Validate stored upload metadata
    if (
      !ALLOWED_VIDEO_TYPES.includes(video.mime_type) ||
      !Number.isSafeInteger(Number(video.file_size_bytes)) ||
      Number(video.file_size_bytes) <= 0 ||
      Number(video.file_size_bytes) > MAX_FILE_SIZE
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid video upload metadata." },
        { status: 400 },
      );
    }

    // 8. Generate temporary B2 upload URL
    const uploadUrl = await createVideoUploadUrl(
      video.storage_key,
      video.mime_type,
    );

    // 9. Return URL to authenticated creator
    return NextResponse.json({
      success: true,
      message: "Upload authorization created.",
      videoId: video.id,
      uploadUrl,
      storageKey: video.storage_key,
      contentType: video.mime_type,
      expiresIn: 600,
      method: "PUT",
    });
  } catch (error) {
    console.error("Upload signing error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Could not authorize video upload.",
      },
      { status: 500 },
    );
  }
}
