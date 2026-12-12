import { NextResponse } from "next/server";
import { deleteVideo, updateVideoDetails } from "@/features/videos/service";
import { isUuid } from "@/features/videos/utils";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  if (!isUuid(videoId.trim())) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const normalizedBody =
    typeof body === "object" && body !== null && !Array.isArray(body)
      ? {
          ...(body as Record<string, unknown>),
          description:
            typeof (body as Record<string, unknown>).description === "string"
              ? ((body as Record<string, unknown>).description as string).trim()
              : (body as Record<string, unknown>).description === undefined ||
                  (body as Record<string, unknown>).description === null
                ? ""
                : (body as Record<string, unknown>).description,
          tags:
            (body as Record<string, unknown>).tags === undefined ||
            (body as Record<string, unknown>).tags === null
              ? []
              : (body as Record<string, unknown>).tags,
        }
      : body;

  const result = await updateVideoDetails(videoId, normalizedBody);

  if (result.status === "ok") {
    return NextResponse.json({ video: result.video });
  }
  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }
  if (result.status === "validation_error") {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }
  if (result.status === "not_found") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }
  return NextResponse.json({ error: result.message }, { status: 500 });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  if (!isUuid(videoId.trim())) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  const result = await deleteVideo(videoId);

  if (result.status === "ok") {
    return NextResponse.json({ deleted: true, videoId: result.videoId });
  }
  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }
  if (result.status === "not_found") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }
  return NextResponse.json({ error: result.message }, { status: 500 });
}
