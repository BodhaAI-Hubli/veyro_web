import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { recordVideoView } from "@/features/videos/engagement";
import {
  checkRateLimit,
  getHashedClientIp,
  getViewHashSecret,
  hashDailySessionId,
  hashViewerToken,
} from "@/features/videos/rate-limit";
import { isUuid } from "@/features/videos/utils";

const VIEWER_COOKIE_NAME = "veyro_vid";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const COOKIE_MIN_PER_MIN = 20;
const COOKIE_PER_VIDEO_10_MIN = 3;
const IP_MAX_PER_MIN = 30;
const IP_PER_VIDEO_10_MIN = 5;

export async function POST(
  _request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  const secret = getViewHashSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "View tracking is temporarily unavailable." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  const cookieStore = await cookies();
  const existingToken = cookieStore.get(VIEWER_COOKIE_NAME)?.value?.trim();
  const isExistingValid = Boolean(existingToken && existingToken.length >= 16);
  const token = isExistingValid && existingToken ? existingToken : randomUUID();

  const viewerHash = hashViewerToken(token, secret);
  const sessionId = hashDailySessionId(token, secret);
  const ipHash = await getHashedClientIp(secret);

  const cookieMinuteAllowed = checkRateLimit(
    `view:cookie:${viewerHash}`,
    COOKIE_MIN_PER_MIN,
    60_000,
  );
  const cookieVideoAllowed = checkRateLimit(
    `view:cookie-vid:${viewerHash}:${normalizedId}`,
    COOKIE_PER_VIDEO_10_MIN,
    10 * 60_000,
  );

  const ipMinuteAllowed =
    !ipHash || checkRateLimit(`view:ip:${ipHash}`, IP_MAX_PER_MIN, 60_000);
  const ipVideoAllowed =
    !ipHash ||
    checkRateLimit(
      `view:ip-vid:${ipHash}:${normalizedId}`,
      IP_PER_VIDEO_10_MIN,
      10 * 60_000,
    );

  if (
    !cookieMinuteAllowed ||
    !cookieVideoAllowed ||
    !ipMinuteAllowed ||
    !ipVideoAllowed
  ) {
    return NextResponse.json(
      { error: "Too many view requests. Please wait a moment." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  const result = await recordVideoView(normalizedId, sessionId, viewerHash);

  if (result.status !== "ok") {
    const status = result.status === "not_found" ? 404 : 500;
    const message =
      result.status === "not_found" ? "Video not found." : "Could not record view.";
    return NextResponse.json(
      { error: message },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const response = NextResponse.json(
    {
      counted: result.counted,
      newViewCount: result.newViewCount,
    },
    { headers: { "Cache-Control": "no-store" } },
  );

  if (!isExistingValid) {
    response.cookies.set(VIEWER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
    });
  }

  return response;
}
