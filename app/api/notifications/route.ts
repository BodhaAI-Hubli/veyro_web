import { NextResponse } from "next/server";
import { getNotifications } from "@/features/notifications/service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filter = searchParams.get("filter");
  const limit = searchParams.get("limit");

  const result = await getNotifications({ filter, limit });

  if (result.status === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "no_profile") {
    return NextResponse.json(
      {
        notifications: [],
        unreadCount: 0,
        filter: filter === "unread" ? "unread" : "all",
        hasMore: false,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status !== "ok") {
    return NextResponse.json(
      { error: "Could not load notifications right now." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    {
      notifications: result.notifications,
      unreadCount: result.unreadCount,
      filter: result.filter,
      hasMore: result.hasMore,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
