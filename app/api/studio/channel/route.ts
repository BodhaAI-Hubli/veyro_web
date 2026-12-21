import { NextResponse } from "next/server";
import { updateChannelRegion } from "@/features/channels/service";

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const rawRegion =
    typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as { region?: unknown }).region
      : undefined;

  const result = await updateChannelRegion(rawRegion);

  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }

  if (result.status === "invalid") {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }

  if (result.status === "no_channel") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }

  if (result.status !== "ok") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    channelId: result.channelId,
    region: result.region,
  });
}
