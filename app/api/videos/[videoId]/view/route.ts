import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  checkRateLimit,
  getClientRateLimitKey,
  hashViewerToken,
} from "@/features/videos/rate-limit";
import { recordVideoView } from "@/features/videos/engagement";
import { isUuid } from "@/features/videos/utils";

const VIEWER_COOKIE_NAME = "veyro_vid";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
const GLOBAL_VIEW_LIMIT_PER_MIN = 20;
const PER_VIDEO_LIMIT_PER_TEN_MIN = 3;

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
  const clientKey = await getClientRateLimitKey(userId);

  if (
    !checkRateLimit(`view:global:${clientKey}`, GLOBAL_VIEW_LIMIT_PER_MIN, 60_000) ||
    !checkRateLimit(
      `view:video:${clientKey}:${normalizedId}`,
      PER_VIDEO_LIMIT_PER_TEN_MIN,
      10 * 60_000,
    )
  ) {
    return NextResponse.json(
      { error: "Too many view requests. Please wait a moment." },
      { status: 429 },
    );
  }

  let newCookieToken: string | null = null;
  let viewerHash: string | null = null;

  if (!userId) {
    const cookieStore = await cookies();
    const existingToken = cookieStore.get(VIEWER_COOKIE_NAME)?.value?.trim();
    const token = existingToken && existingToken.length >= 16 ? existingToken : randomUUID();

    if (token !== existingToken) {
      newCookieToken = token;
    }

    viewerHash = hashViewerToken(token);
  }

  const result = await recordVideoView(normalizedId, viewerHash);

  if (result.status !== "ok") {
    if (result.status === "not_found") {
      return NextResponse.json({ error: "Video not found." }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Could not record view." },
      { status: 500 },
    );
  }

  const response = NextResponse.json({
    counted: result.counted,
    viewCount: result.viewCount,
  });

  if (newCookieToken) {
    response.cookies.set(VIEWER_COOKIE_NAME, newCookieToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: COOKIE_MAX_AGE_SECONDS,
    });
  }

  return response;
}
