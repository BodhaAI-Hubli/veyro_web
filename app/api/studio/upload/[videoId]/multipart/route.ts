import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  MAX_VIDEO_SIZE,
  MULTIPART_PART_SIZE,
  abortVideoMultipartUpload,
  createVideoMultipartUpload,
  listUploadedVideoParts,
  normalizeMimeType,
} from "@/lib/b2";

type RouteContext = {
  params: Promise<{ videoId: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isB2UploadMissingError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    err.name === "NoSuchUpload" ||
    err.Code === "NoSuchUpload" ||
    err.$metadata?.httpStatusCode === 404
  );
}

export async function POST(request: Request, { params }: RouteContext) {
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
    const rawBody: unknown = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { error: "File metadata is required to start or resume an upload." },
        { status: 400 },
      );
    }

    const body = rawBody as Record<string, unknown>;
    const clientFilename =
      typeof body.originalFilename === "string"
        ? body.originalFilename.trim()
        : "";
    const clientSize = body.fileSizeBytes;
    const clientMimeType =
      typeof body.mimeType === "string"
        ? normalizeMimeType(body.mimeType)
        : "";

    if (
      !clientFilename ||
      typeof clientSize !== "number" ||
      !Number.isSafeInteger(clientSize) ||
      !clientMimeType
    ) {
      return NextResponse.json(
        { error: "Valid file name, size, and format are required." },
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
        { error: "Creator profile not found." },
        { status: 403 },
      );
    }

    const { data: video, error: videoError } = await supabase
      .from("videos")
      .select(
        "id, profile_id, storage_key, original_filename, mime_type, file_size_bytes, status",
      )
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
        { error: "Only drafts can start or resume an upload." },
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

    // Verify client file matches the draft before initiating or resuming.
    if (
      clientFilename !== video.original_filename ||
      clientSize !== fileSize ||
      clientMimeType !== normalizeMimeType(video.mime_type)
    ) {
      return NextResponse.json(
        { error: "Selected file does not match the video draft." },
        { status: 409 },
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
    const totalParts = Math.ceil(fileSize / MULTIPART_PART_SIZE);

    // Check for an existing upload session to resume cleanly.
    const { data: existingSessions, error: existingSessionError } =
      await supabase.rpc("get_video_upload_session", { p_video_id: video.id });

    if (existingSessionError) {
      throw existingSessionError;
    }

    if (existingSessions?.length) {
      const session = existingSessions[0];

      if (session.status !== "initiated") {
        return NextResponse.json(
          { error: "Upload session is no longer active." },
          { status: 409 },
        );
      }

      if (
        session.storage_key !== videoStorageKey ||
        Number(session.expected_size) !== fileSize ||
        normalizeMimeType(session.mime_type) !==
          normalizeMimeType(video.mime_type)
      ) {
        return NextResponse.json(
          { error: "Upload session metadata mismatch." },
          { status: 409 },
        );
      }

      try {
        const listedParts = await listUploadedVideoParts(
          session.storage_key,
          session.b2_upload_id,
        );

        const hasIncompatiblePartSize = listedParts.some(
          (part) =>
            (part.PartNumber < totalParts &&
              part.Size !== MULTIPART_PART_SIZE) ||
            (part.PartNumber === totalParts && part.Size > MULTIPART_PART_SIZE),
        );

        if (hasIncompatiblePartSize) {
          await abortVideoMultipartUpload(
            session.storage_key,
            session.b2_upload_id,
          ).catch(() => undefined);
          await supabase.rpc("abort_video_upload_session", {
            p_video_id: video.id,
          });

          return NextResponse.json(
            {
              error:
                "Previous upload used an older chunk size. Please start a fresh upload.",
            },
            { status: 409 },
          );
        }

        return NextResponse.json({
          success: true,
          videoId,
          partSize: MULTIPART_PART_SIZE,
          totalParts,
          resumed: true,
          uploadedParts: listedParts.map(({ PartNumber, ETag }) => ({
            PartNumber,
            ETag,
          })),
        });
      } catch (listError) {
        if (isB2UploadMissingError(listError)) {
          await supabase.rpc("abort_video_upload_session", {
            p_video_id: video.id,
          });
          return NextResponse.json(
            {
              error:
                "This upload session has expired. Please start a fresh upload.",
            },
            { status: 409 },
          );
        }

        throw listError;
      }
    }

    // No session exists yet: create a fresh B2 multipart upload and DB session.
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
      totalParts,
      resumed: false,
      uploadedParts: [],
    });
  } catch (error) {
    console.error("[VEYRO] Multipart initialization failed:", error);

    // Do not leave an untracked B2 multipart upload behind.
    if (uploadId && storageKey) {
      try {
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
