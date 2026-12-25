import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { checkRateLimit } from "@/features/videos/rate-limit";
import { setWatchHistoryPaused } from "@/features/videos/service";

const SETTINGS_RATE_LIMIT_PER_MIN = 20;
const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function PATCH(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Sign in to update watch history settings." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (
    !checkRateLimit(
      `history-settings:user_${userId}`,
      SETTINGS_RATE_LIMIT_PER_MIN,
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

  const paused = (body as { paused?: unknown } | null)?.paused;
  if (typeof paused !== "boolean") {
    return NextResponse.json(
      { error: "Expected boolean 'paused' field." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const result = await setWatchHistoryPaused(paused);
  if (result.status === "ok") {
    return NextResponse.json(
      { paused: Boolean(result.paused) },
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
