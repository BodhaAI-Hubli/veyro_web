import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { checkRateLimit } from "@/features/videos/rate-limit";
import { toggleVideoLike } from "@/features/videos/engagement";
import { isUuid } from "@/features/videos/utils";

const LIKE_RATE_LIMIT_PER_MIN = 30;

export async function POST(
  _request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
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

  const result = await toggleVideoLike(normalizedId);

  if (result.status === "ok") {
    return NextResponse.json({
      liked: result.liked,
      likeCount: result.likeCount,
    });
  }

  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }

  if (result.status === "not_found") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }

  return NextResponse.json({ error: result.message }, { status: 500 });
}
