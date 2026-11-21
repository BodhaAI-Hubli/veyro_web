import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { abortVideoMultipartUpload } from "@/lib/b2";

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

  try {
    const supabase = await createServerSupabaseClient();

    const { data: sessions, error: sessionError } = await supabase.rpc(
      "get_video_upload_session",
      { p_video_id: videoId },
    );

    if (sessionError || !sessions?.length) {
      return NextResponse.json(
        { error: "Upload session not found." },
        { status: 404 },
      );
    }

    const session = sessions[0];

    if (session.status !== "initiated") {
      return NextResponse.json(
        { error: "Upload session is already closed." },
        { status: 409 },
      );
    }

    await abortVideoMultipartUpload(session.storage_key, session.b2_upload_id);

    const { error: updateError } = await supabase.rpc(
      "abort_video_upload_session",
      { p_video_id: videoId },
    );

    if (updateError) {
      console.error("[VEYRO] Session abort update failed:", updateError);

      return NextResponse.json(
        { error: "B2 upload aborted, but session status was not updated." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Multipart upload aborted.",
    });
  } catch (error) {
    console.error("[VEYRO] Multipart abort failed:", error);

    return NextResponse.json(
      { error: "Could not abort multipart upload." },
      { status: 500 },
    );
  }
}
