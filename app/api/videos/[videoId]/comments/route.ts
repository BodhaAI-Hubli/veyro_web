import { NextResponse } from "next/server";
import {
  createVideoComment,
  listVideoComments,
} from "@/features/comments/service";
import { isUuid } from "@/features/videos/utils";

export async function GET(
  request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  if (!isUuid(videoId.trim())) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  const url = new URL(request.url);
  const page = url.searchParams.get("page");
  const pageSize = url.searchParams.get("pageSize");

  const result = await listVideoComments(videoId, { page, pageSize });

  if (result.status === "not_found") {
    return NextResponse.json(
      { error: "Video not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (result.status === "error") {
    return NextResponse.json(
      { error: "Could not load comments." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      comments: result.comments,
      totalCount: result.totalCount,
      page: result.page,
      pageSize: result.pageSize,
      hasMore: result.hasMore,
      commentsEnabled: result.commentsEnabled,
      isVideoOwner: result.isVideoOwner,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(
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

  const result = await createVideoComment(videoId, body);

  if (result.status === "ok") {
    return NextResponse.json(
      { comment: result.comment, commentCount: result.commentCount },
      { status: 201 },
    );
  }

  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }
  if (result.status === "no_profile") {
    return NextResponse.json(
      { error: result.message, onboardingUrl: "/onboarding" },
      { status: 409 },
    );
  }
  if (result.status === "validation_error") {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }
  if (result.status === "comments_disabled") {
    return NextResponse.json({ error: result.message }, { status: 409 });
  }
  if (result.status === "not_found") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }
  if (result.status === "rate_limited") {
    return NextResponse.json({ error: result.message }, { status: 429 });
  }
  return NextResponse.json({ error: result.message }, { status: 500 });
}
