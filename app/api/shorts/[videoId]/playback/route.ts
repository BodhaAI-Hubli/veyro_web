import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getShortPlaybackUrl } from "@/features/videos/service";
import {
  checkRateLimit,
  getHashedClientIp,
  getViewHashSecret,
} from "@/features/videos/rate-limit";
import { isUuid } from "@/features/videos/utils";

const PLAYBACK_REFRESH_IP_LIMIT_PER_MIN = 30;
const PLAYBACK_REFRESH_USER_LIMIT_PER_MIN = 40;

export async function GET(
  _request: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const { videoId } = await context.params;
  const normalizedId = videoId.trim();

  if (!isUuid(normalizedId)) {
    return NextResponse.json(
      { error: "Short not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const [{ userId }, secret] = await Promise.all([
    auth(),
    Promise.resolve(getViewHashSecret()),
  ]);

  const ipHash = secret ? await getHashedClientIp(secret) : null;
  const rateKey = userId
    ? `short-playback:user:${userId}`
    : ipHash
      ? `short-playback:ip:${ipHash}`
      : "short-playback:anon";
  const rateLimit = userId
    ? PLAYBACK_REFRESH_USER_LIMIT_PER_MIN
    : PLAYBACK_REFRESH_IP_LIMIT_PER_MIN;

  if (!checkRateLimit(rateKey, rateLimit, 60_000)) {
    return NextResponse.json(
      { error: "Too many playback requests. Please wait a moment." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  const result = await getShortPlaybackUrl(normalizedId);

  if (result.status === "not_found") {
    return NextResponse.json(
      { error: "Short not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (result.status === "error") {
    return NextResponse.json(
      { error: "Could not refresh playback URL." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { playbackUrl: result.playbackUrl },
    { headers: { "Cache-Control": "no-store" } },
  );
}
