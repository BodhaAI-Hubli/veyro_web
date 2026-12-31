import { NextResponse } from "next/server";
import { muteNotificationChannel } from "@/features/notifications/service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const rawChannelId =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>).channelId
      : null;

  if (typeof rawChannelId !== "string" || !rawChannelId.trim()) {
    return NextResponse.json(
      { error: "channelId is required." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const result = await muteNotificationChannel(rawChannelId);

  if (result.status === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "invalid") {
    return NextResponse.json(
      { error: "Invalid channel ID." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "not_found") {
    return NextResponse.json(
      { error: "Channel not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status !== "ok") {
    return NextResponse.json(
      { error: "Could not mute channel notifications." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { ok: true, channelId: result.channelId },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
