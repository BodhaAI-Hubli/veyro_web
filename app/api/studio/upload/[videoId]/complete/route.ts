import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { notifySubscribersOnPublish } from "@/features/notifications/service";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  MAX_THUMBNAIL_SIZE,
  MULTIPART_PART_SIZE,
  completeVideoMultipartUpload,
  deleteStorageObject,
  isAllowedThumbnailType,
  promoteThumbnailObject,
  resolveVerifiedThumbnailDestination,
  verifyThumbnailObject,
  verifyVideoObject,
} from "@/lib/b2";

type RouteContext = {
  params: Promise<{ videoId: string }>;
};

type SubmittedPart = {
  PartNumber: number;
  ETag: string;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PART_SIZE = MULTIPART_PART_SIZE;

async function persistThumbnailStorageKey(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  profileId: string,
  videoId: string,
  destinationKey: string,
) {
  const { error: rpcError } = await supabase.rpc("set_video_thumbnail", {
    p_video_id: videoId,
    p_thumbnail_storage_key: destinationKey,
  });

  if (!rpcError) {
    return null;
  }

  // Allow code deployment before migration 20261212000000 is applied:
  // fall back to direct column update of thumbnail_storage_key only (never thumbnail_url).
  if (rpcError.code === "PGRST202" || rpcError.code === "42883") {
    const { error: fallbackError } = await supabase
      .from("videos")
      .update({ thumbnail_storage_key: destinationKey })
      .eq("id", videoId)
      .eq("profile_id", profileId);

    return fallbackError;
  }

  return rpcError;
}

async function attachVerifiedThumbnail(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  profileId: string,
  videoId: string,
  rawThumbnailStorageKey: unknown,
): Promise<{ attached: boolean; warning?: string }> {
  if (
    typeof rawThumbnailStorageKey !== "string" ||
    !rawThumbnailStorageKey.trim()
  ) {
    return { attached: false };
  }

  const pendingKey = rawThumbnailStorageKey.trim();

  try {
    const destinationKey = resolveVerifiedThumbnailDestination(
      pendingKey,
      profileId,
      videoId,
    );

    if (!destinationKey) {
      return {
        attached: false,
        warning: "Video is ready, but the thumbnail key could not be verified.",
      };
    }

    const head = await verifyThumbnailObject(pendingKey);

    if (
      head.contentLength === null ||
      head.contentLength <= 0 ||
      head.contentLength > MAX_THUMBNAIL_SIZE ||
      !head.contentType ||
      !isAllowedThumbnailType(head.contentType)
    ) {
      await deleteStorageObject(pendingKey).catch(() => undefined);
      return {
        attached: false,
        warning:
          "Video is ready, but the uploaded thumbnail failed type or 2 MB size verification.",
      };
    }

    await promoteThumbnailObject(pendingKey, destinationKey);

    const updateError = await persistThumbnailStorageKey(
      supabase,
      profileId,
      videoId,
      destinationKey,
    );

    if (updateError) {
      console.warn("[VEYRO] Could not persist video thumbnail:", {
        videoId,
        code: updateError.code,
        message: updateError.message,
      });
      return {
        attached: false,
        warning:
          "Video is ready, but the thumbnail could not be saved to the database.",
      };
    }

    return { attached: true };
  } catch (error) {
    console.warn("[VEYRO] Non-blocking thumbnail verification failed:", {
      videoId,
      error,
    });
    return {
      attached: false,
      warning:
        "Video is ready, but thumbnail verification failed. You can update it later.",
    };
  }
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ success: false, error: message }, { status });
}

export async function POST(request: Request, { params }: RouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return errorResponse("Authentication required.", 401);
  }

  const { videoId } = await params;

  if (!UUID_PATTERN.test(videoId)) {
    return errorResponse("Invalid video ID.", 400);
  }

  try {
    // 1. Validate request body.
    const body: unknown = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      !("parts" in body) ||
      !Array.isArray(body.parts) ||
      body.parts.length === 0
    ) {
      return errorResponse("Multipart parts are required.", 400);
    }

    const rawThumbnailStorageKey =
      "thumbnailStorageKey" in body ? body.thumbnailStorageKey : undefined;

    const parts: SubmittedPart[] = [];

    for (const item of body.parts) {
      if (!item || typeof item !== "object") {
        return errorResponse("Invalid multipart part.", 400);
      }

      const part = item as Record<string, unknown>;

      if (
        !Number.isInteger(part.PartNumber) ||
        typeof part.PartNumber !== "number" ||
        part.PartNumber < 1 ||
        part.PartNumber > 10000 ||
        typeof part.ETag !== "string" ||
        !part.ETag.trim() ||
        part.ETag.length > 256
      ) {
        return errorResponse("Invalid multipart part details.", 400);
      }

      parts.push({
        PartNumber: part.PartNumber,
        ETag: part.ETag.trim(),
      });
    }

    // 2. Sort parts and reject duplicates.
    parts.sort((a, b) => a.PartNumber - b.PartNumber);

    const uniquePartNumbers = new Set(parts.map((part) => part.PartNumber));

    if (uniquePartNumbers.size !== parts.length) {
      return errorResponse("Duplicate multipart part numbers.", 400);
    }

    // 3. Initialize Supabase.
    const supabase = await createServerSupabaseClient();

    // 4. Find authenticated creator profile.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("[VEYRO] Profile lookup failed:", profileError);
      return errorResponse("Could not verify creator profile.", 500);
    }

    if (!profile) {
      return errorResponse("Creator profile not found.", 403);
    }

    // 5. Find video owned by this creator.
    const { data: video, error: videoError } = await supabase
      .from("videos")
      .select(
        "id, profile_id, status, storage_key, file_size_bytes, mime_type, visibility",
      )
      .eq("id", videoId)
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (videoError) {
      console.error("[VEYRO] Video lookup failed:", videoError);
      return errorResponse("Could not retrieve video.", 500);
    }

    if (!video) {
      return errorResponse("Video not found or access denied.", 404);
    }

    // 6. Get upload session.
    const { data: sessions, error: sessionError } = await supabase.rpc(
      "get_video_upload_session",
      { p_video_id: videoId },
    );

    if (sessionError) {
      console.error("[VEYRO] Upload session lookup failed:", sessionError);
      return errorResponse("Could not retrieve upload session.", 500);
    }

    if (!sessions?.length) {
      return errorResponse("Upload session not found.", 404);
    }

    const session = sessions[0];

    // 7. Handle already completed uploads safely.
    if ((video.status === "ready" || video.status === "uploaded") && session.status === "completed") {
      return NextResponse.json({
        success: true,
        video: {
          id: video.id,
          status: "ready",
          visibility: video.visibility,
        },
        objectVerified: true,
        message: "Video upload was already completed.",
      });
    }

    if (video.status !== "draft" && video.status !== "uploaded") {
      return errorResponse(
        `Video cannot be completed from status: ${video.status}.`,
        409,
      );
    }

    if (
      session.storage_key !== video.storage_key ||
      Number(session.expected_size) !== Number(video.file_size_bytes) ||
      session.mime_type !== video.mime_type
    ) {
      console.error("[VEYRO] Upload session metadata mismatch:", {
        videoId,
      });

      return errorResponse("Upload session metadata mismatch.", 409);
    }

    if (
      !Number.isSafeInteger(Number(session.expected_size)) ||
      Number(session.expected_size) <= 0
    ) {
      return errorResponse("Invalid expected upload size.", 400);
    }

    const expectedPartCount = Math.ceil(
      Number(session.expected_size) / PART_SIZE,
    );

    if (parts.length !== expectedPartCount) {
      return errorResponse(
        "Uploaded part count does not match expected file size.",
        400,
      );
    }

    // 8. Verify sequential part numbers.
    for (let index = 0; index < expectedPartCount; index++) {
      if (parts[index].PartNumber !== index + 1) {
        return errorResponse(
          "Multipart parts are incomplete or incorrectly numbered.",
          400,
        );
      }
    }

    // 9. Complete B2 upload if session is still initiated.
    if (session.status === "initiated") {
      await completeVideoMultipartUpload(
        session.storage_key,
        session.b2_upload_id,
        parts,
      );

      console.info("[VEYRO] B2 multipart upload completed:", videoId);
    } else if (session.status !== "completed") {
      return errorResponse("Upload session is not active.", 409);
    }

    // 10. Verify actual object stored in B2.
    const object = await verifyVideoObject(session.storage_key);

    if (
      object.contentLength === null ||
      Number(object.contentLength) !== Number(session.expected_size)
    ) {
      console.error("[VEYRO] B2 object size verification failed:", {
        videoId,
        expected: session.expected_size,
        actual: object.contentLength,
      });

      return errorResponse("Stored video size verification failed.", 409);
    }

    if (
      object.contentType &&
      object.contentType.split(";")[0].trim().toLowerCase() !==
        String(session.mime_type).split(";")[0].trim().toLowerCase()
    ) {
      console.error("[VEYRO] B2 MIME verification failed:", {
        videoId,
        expected: session.mime_type,
        actual: object.contentType,
      });

      return errorResponse("Stored video MIME type verification failed.", 409);
    }

    // 11. Mark upload session completed if not already completed.
    if (session.status === "initiated") {
      const { error: sessionCompleteError } = await supabase.rpc(
        "complete_video_upload_session",
        { p_video_id: videoId },
      );

      if (sessionCompleteError) {
        console.error(
          "[VEYRO] Upload session completion failed:",
          sessionCompleteError,
        );

        return errorResponse(
          "Video is stored, but the upload session could not be finalized.",
          500,
        );
      }
    }

    // 11b. Verify & attach optional thumbnail (non-blocking: video upload must still succeed).
    const thumbnailOutcome = await attachVerifiedThumbnail(
      supabase,
      profile.id,
      videoId,
      rawThumbnailStorageKey,
    );

    // 12. Transition draft -> ready (direct publishing for MVP without transcoding).
    const expectedStatus = video.status === "uploaded" ? "uploaded" : "draft";
    const { data: transition, error: transitionError } = await supabase.rpc(
      "transition_video_status",
      {
        p_video_id: videoId,
        p_expected_status: expectedStatus,
        p_new_status: "ready",
      },
    );

    if (transitionError || !transition?.length) {
      console.error("[VEYRO] Video status transition failed:", {
        videoId,
        transitionError,
        transition,
      });

      return errorResponse(
        "Video is stored and verified, but its database status could not be updated. Check server logs.",
        409,
      );
    }

    const updatedVideo = transition[0];

    // 12b. Best-effort subscriber notifications for public uploads (never fails upload).
    if (video.visibility === "public") {
      await notifySubscribersOnPublish(videoId);
    }

    try {
      revalidateTag("public-videos", { expire: 0 });
      revalidatePath("/");
      revalidatePath("/studio");
      revalidatePath("/studio/videos");
    } catch {
      // Cache revalidation errors are non-fatal for finalized uploads.
    }

    console.info("[VEYRO] Video upload successfully finalized:", {
      videoId,
      status: updatedVideo.status,
      thumbnailAttached: thumbnailOutcome.attached,
    });

    // 13. Return success.
    return NextResponse.json({
      success: true,
      video: {
        id: updatedVideo.id,
        status: updatedVideo.status,
        visibility: video.visibility,
      },
      objectVerified: true,
      thumbnailAttached: thumbnailOutcome.attached,
      thumbnailWarning: thumbnailOutcome.warning,
      message: "Video uploaded and verified successfully.",
    });
  } catch (error) {
    console.error("[VEYRO] Multipart completion failed:", {
      videoId,
      error,
    });

    return errorResponse(
      "Could not complete video upload. Check server logs for details.",
      500,
    );
  }
}
