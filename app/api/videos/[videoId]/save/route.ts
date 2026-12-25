import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { checkRateLimit } from "@/features/videos/rate-limit";
import { saveVideo, unsaveVideo } from "@/features/videos/service";
import type { SaveVideoResult } from "@/features/videos/types";
import { isUuid } from "@/features/videos/utils";

const SAVE_RATE_LIMIT_PER_MIN = 30;
const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function mapSaveResponse(result: SaveVideoResult) {
  if (result.status === "ok") {
    return NextResponse.json(
      { saved: result.saved },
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

  if (result.status === "forbidden" || result.status === "cap_reached") {
    return NextResponse.json(
      { error: result.message },
      { status: 409, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { error: result.message },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}

export async function POST(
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
      { error: "Sign in to save videos." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (!checkRateLimit(`save:user_${userId}`, SAVE_RATE_LIMIT_PER_MIN, 60_000)) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  const result = await saveVideo(videoId);
  return mapSaveResponse(result);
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
      { error: "Sign in to update saved videos." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (!checkRateLimit(`save:user_${userId}`, SAVE_RATE_LIMIT_PER_MIN, 60_000)) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  const result = await unsaveVideo(videoId);
  return mapSaveResponse(result);
}
