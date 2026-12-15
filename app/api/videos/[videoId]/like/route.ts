import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { likeVideo, unlikeVideo } from "@/features/videos/engagement";
import { checkRateLimit } from "@/features/videos/rate-limit";
import type { LikeVideoResult } from "@/features/videos/types";
import { isUuid } from "@/features/videos/utils";

const LIKE_RATE_LIMIT_PER_MIN = 30;

function mapLikeResponse(result: LikeVideoResult) {
  if (result.status === "ok") {
    return NextResponse.json({
      liked: result.liked,
      likeCount: result.likeCount,
    });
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

  if (result.status === "not_found") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }

  if (result.status === "forbidden") {
    return NextResponse.json({ error: result.message }, { status: 409 });
  }

  return NextResponse.json({ error: result.message }, { status: 500 });
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  if (!isUuid(videoId.trim())) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Sign in to like videos." },
      { status: 401 },
    );
  }

  if (!checkRateLimit(`like:user_${userId}`, LIKE_RATE_LIMIT_PER_MIN, 60_000)) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429 },
    );
  }

  const result = await likeVideo(videoId);
  return mapLikeResponse(result);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  if (!isUuid(videoId.trim())) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Sign in to update likes." },
      { status: 401 },
    );
  }

  if (!checkRateLimit(`like:user_${userId}`, LIKE_RATE_LIMIT_PER_MIN, 60_000)) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429 },
    );
  }

  const result = await unlikeVideo(videoId);
  return mapLikeResponse(result);
}
