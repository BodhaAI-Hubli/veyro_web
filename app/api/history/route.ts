import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { checkRateLimit } from "@/features/videos/rate-limit";
import {
  clearAllWatchHistory,
  recordWatchProgress,
  removeWatchHistoryItem,
} from "@/features/videos/service";
import { isUuid } from "@/features/videos/utils";

const HISTORY_RATE_LIMIT_PER_MIN = 60;
const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Sign in to record watch history." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (
    !checkRateLimit(
      `history:user_${userId}`,
      HISTORY_RATE_LIMIT_PER_MIN,
      60_000,
    )
  ) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid watch history payload." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const payload = body as {
    videoId?: unknown;
    progressSeconds?: unknown;
    durationSeconds?: unknown;
  } | null;

  const videoId =
    typeof payload?.videoId === "string" ? payload.videoId.trim() : "";
  if (!isUuid(videoId)) {
    return NextResponse.json(
      { error: "Video not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const rawProgress = Number(payload?.progressSeconds);
  if (!Number.isFinite(rawProgress) || rawProgress < 0) {
    return NextResponse.json(
      { error: "Invalid playback progress." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const rawDuration =
    payload?.durationSeconds !== undefined && payload?.durationSeconds !== null
      ? Number(payload.durationSeconds)
      : null;

  const result = await recordWatchProgress(
    videoId,
    rawProgress,
    rawDuration !== null && Number.isFinite(rawDuration) ? rawDuration : null,
  );

  if (
    result.status === "recorded" ||
    result.status === "completed" ||
    result.status === "paused"
  ) {
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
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

export async function DELETE(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Sign in to manage watch history." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (
    !checkRateLimit(
      `history:user_${userId}`,
      HISTORY_RATE_LIMIT_PER_MIN,
      60_000,
    )
  ) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const payload = body as { clearAll?: unknown; videoId?: unknown } | null;

  if (payload?.clearAll === true) {
    const result = await clearAllWatchHistory();
    if (result.status === "ok") {
      return NextResponse.json({ cleared: true }, { headers: NO_STORE_HEADERS });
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
    return NextResponse.json(
      { error: result.message },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const videoId =
    typeof payload?.videoId === "string" ? payload.videoId.trim() : "";
  if (!isUuid(videoId)) {
    return NextResponse.json(
      { error: "Video not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const result = await removeWatchHistoryItem(videoId);
  if (result.status === "ok") {
    return NextResponse.json({ removed: true }, { headers: NO_STORE_HEADERS });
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
