import { NextResponse } from "next/server";
import { markNotificationRead } from "@/features/notifications/service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  const result = await markNotificationRead(id);

  if (result.status === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "invalid") {
    return NextResponse.json(
      { error: "Invalid notification ID." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status === "not_found") {
    return NextResponse.json(
      { error: "Notification not found." },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  if (result.status !== "ok") {
    return NextResponse.json(
      { error: "Could not update notification." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { ok: true, id: result.id, unreadCount: result.unreadCount },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
