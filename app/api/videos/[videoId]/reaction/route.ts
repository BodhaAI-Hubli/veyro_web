import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { checkRateLimit } from "@/features/videos/rate-limit";
import { setVideoReaction } from "@/features/videos/service";
import type { SetVideoReactionResult } from "@/features/videos/types";
import { isUuid } from "@/features/videos/utils";

const REACTION_RATE_LIMIT_PER_MIN = 30;
const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function mapReactionResponse(result: SetVideoReactionResult) {
  if (result.status === "ok") {
    return NextResponse.json(
      {
        reaction: result.reaction,
        likeCount: result.likeCount,
      },
      { headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "unauthenticated") {
    return NextResponse.json(
      { error: result.message },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "no_profile") {
    return NextResponse.json(
      { error: result.message, onboardingUrl: "/onboarding" },
      { status: 409, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "not_found") {
    return NextResponse.json(
      { error: result.message },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "forbidden") {
    return NextResponse.json(
      { error: result.message },
      { status: 409, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "invalid") {
    return NextResponse.json(
      { error: result.message },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { error: result.message },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  if (!isUuid(videoId.trim())) {
    return NextResponse.json(
      { error: "Video not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Sign in to react to videos." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid reaction payload." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const value = (body as { value?: unknown } | null)?.value;
  if (value !== 1 && value !== -1) {
    return NextResponse.json(
      { error: "Reaction value must be 1 or -1." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (
    !checkRateLimit(`like:user_${userId}`, REACTION_RATE_LIMIT_PER_MIN, 60_000)
  ) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  const result = await setVideoReaction(videoId, value);
  return mapReactionResponse(result);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  if (!isUuid(videoId.trim())) {
    return NextResponse.json(
      { error: "Video not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Sign in to update reactions." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (
    !checkRateLimit(`like:user_${userId}`, REACTION_RATE_LIMIT_PER_MIN, 60_000)
  ) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  const result = await setVideoReaction(videoId, 0);
  return mapReactionResponse(result);
}
