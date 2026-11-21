import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createVideoMultipartUpload, MAX_VIDEO_SIZE, MULTIPART_PART_SIZE } from "@/lib/b2";

type RouteContext = {
  params: Promise<{ videoId: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(_request: Request, { params }: RouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  const { videoId } = await params;

  if (!UUID_PATTERN.test(videoId)) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  let uploadId: string | null = null;
  let storageKey: string | null = null;

  try {
    const supabase = await createServerSupabaseClient();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "Creator profile not found." },
        { status: 403 },
      );
    }

    const { data: video, error: videoError } = await supabase
      .from("videos")
      .select("id, profile_id, storage_key, mime_type, file_size_bytes, status")
      .eq("id", videoId)
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (videoError || !video) {
      return NextResponse.json(
        { error: "Video not found or access denied." },
        { status: 404 },
      );
    }

    if (video.status !== "draft") {
      return NextResponse.json(
        { error: "Only drafts can start an upload." },
        { status: 409 },
      );
    }

    const fileSize = Number(video.file_size_bytes);

    if (
      !Number.isSafeInteger(fileSize) ||
      fileSize <= 0 ||
      fileSize > MAX_VIDEO_SIZE
    ) {
      return NextResponse.json(
        { error: "Invalid video size." },
        { status: 400 },
      );
    }

    const videoStorageKey = video.storage_key;

    if (!videoStorageKey) {
      return NextResponse.json(
        { error: "Video storage key is missing." },
        { status: 500 },
      );
    }

    storageKey = videoStorageKey;

    uploadId = await createVideoMultipartUpload(
      videoStorageKey,
      video.mime_type,
    );

    const { error: sessionError } = await supabase.rpc(
      "create_video_upload_session",
      {
        p_video_id: video.id,
        p_storage_key: storageKey,
        p_b2_upload_id: uploadId,
        p_expected_size: fileSize,
        p_mime_type: video.mime_type,
      },
    );

    if (sessionError) {
      throw sessionError;
    }

    return NextResponse.json({
      success: true,
      videoId,
      partSize: MULTIPART_PART_SIZE,
      totalParts: Math.ceil(fileSize / MULTIPART_PART_SIZE),
    });
  } catch (error) {
    console.error("[VEYRO] Multipart initialization failed:", error);

    // Do not leave an untracked B2 multipart upload behind.
    if (uploadId && storageKey) {
      try {
        const { abortVideoMultipartUpload } = await import("@/lib/b2");
        await abortVideoMultipartUpload(storageKey, uploadId);
      } catch (abortError) {
        console.error("[VEYRO] Multipart cleanup failed:", abortError);
      }
    }

    return NextResponse.json(
      { error: "Could not initialize multipart upload." },
      { status: 500 },
    );
  }
}
