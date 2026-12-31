import { NextResponse } from "next/server";
import { markAllNotificationsRead } from "@/features/notifications/service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function POST() {
  const result = await markAllNotificationsRead();

  if (result.status === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status !== "ok") {
    return NextResponse.json(
      { error: "Could not mark notifications as read." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      updatedCount: result.updatedCount,
      unreadCount: result.unreadCount,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
