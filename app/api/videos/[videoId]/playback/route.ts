import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  checkRateLimit,
  getHashedClientIp,
  getViewHashSecret,
} from "@/features/videos/rate-limit";
import { getWatchPlaybackUrl } from "@/features/videos/service";
import { isUuid } from "@/features/videos/utils";

const PLAYBACK_REFRESH_IP_LIMIT_PER_MIN = 30;
const PLAYBACK_REFRESH_USER_LIMIT_PER_MIN = 40;
const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(
  _request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  const normalizedId = videoId.trim();

  if (!isUuid(normalizedId)) {
    return NextResponse.json(
      { error: "Video not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  const [{ userId }, secret] = await Promise.all([
    auth(),
    Promise.resolve(getViewHashSecret()),
  ]);

  const ipHash = secret ? await getHashedClientIp(secret) : null;
  const rateKey = userId
    ? `watch-playback:user:${userId}`
    : ipHash
      ? `watch-playback:ip:${ipHash}`
      : "watch-playback:anon";
  const rateLimit = userId
    ? PLAYBACK_REFRESH_USER_LIMIT_PER_MIN
    : PLAYBACK_REFRESH_IP_LIMIT_PER_MIN;

  if (!checkRateLimit(rateKey, rateLimit, 60_000)) {
    return NextResponse.json(
      { error: "Too many playback requests. Please wait a moment." },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  const result = await getWatchPlaybackUrl(normalizedId);

  if (result.status === "not_found") {
    return NextResponse.json(
      { error: "Video not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status !== "ok") {
    return NextResponse.json(
      { error: "Could not refresh playback URL." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { playbackUrl: result.playbackUrl },
    { headers: NO_STORE_HEADERS },
  );
}
