import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createVideoPartUploadUrl, MULTIPART_PART_SIZE } from "@/lib/b2";

type RouteContext = {
  params: Promise<{ videoId: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  try {
    const body = await request.json();

    const partNumbers: unknown = body.partNumbers;

    if (
      !Array.isArray(partNumbers) ||
      partNumbers.length === 0 ||
      partNumbers.length > 100
    ) {
      return NextResponse.json(
        { error: "Request between 1 and 100 part numbers." },
        { status: 400 },
      );
    }

    if (
      !partNumbers.every(
        (number) => Number.isInteger(number) && number >= 1 && number <= 10000,
      )
    ) {
      return NextResponse.json(
        { error: "Invalid part numbers." },
        { status: 400 },
      );
    }

    const uniqueNumbers = [...new Set(partNumbers as number[])];

    if (uniqueNumbers.length !== partNumbers.length) {
      return NextResponse.json(
        { error: "Duplicate part numbers." },
        { status: 400 },
      );
    }

    const supabase = await createServerSupabaseClient();

    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json(
        { error: "Creator profile not found." },
        { status: 403 },
      );
    }

    const { data: video } = await supabase
      .from("videos")
      .select("id, profile_id, file_size_bytes, status")
      .eq("id", videoId)
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (!video || video.status !== "draft") {
      return NextResponse.json(
        { error: "Uploadable draft not found." },
        { status: 404 },
      );
    }

    const { data: sessions, error: sessionError } = await supabase.rpc(
      "get_video_upload_session",
      { p_video_id: videoId },
    );

    if (sessionError || !sessions?.length) {
      return NextResponse.json(
        { error: "Multipart upload session not found." },
        { status: 404 },
      );
    }

    const session = sessions[0];

    if (session.status !== "initiated") {
      return NextResponse.json(
        { error: "Multipart session is no longer active." },
        { status: 409 },
      );
    }

    const totalParts = Math.ceil(
      Number(session.expected_size) / MULTIPART_PART_SIZE,
    );

    if (uniqueNumbers.some((number) => number > totalParts)) {
      return NextResponse.json(
        { error: "Part number exceeds expected upload size." },
        { status: 400 },
      );
    }

    const signedParts = await Promise.all(
      uniqueNumbers.map(async (partNumber) => ({
        partNumber,
        uploadUrl: await createVideoPartUploadUrl(
          session.storage_key,
          session.b2_upload_id,
          partNumber,
        ),
      })),
    );

    return NextResponse.json({
      success: true,
      parts: signedParts,
      expiresIn: 600,
    });
  } catch (error) {
    console.error("[VEYRO] Part signing failed:", error);

    return NextResponse.json(
      { error: "Could not sign upload parts." },
      { status: 500 },
    );
  }
}
