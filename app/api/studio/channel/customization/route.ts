import { NextResponse } from "next/server";
import { updateChannelCustomization } from "@/features/channels/customization";

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const result = await updateChannelCustomization(body);

  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }
  if (result.status === "no_channel") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }
  if (result.status === "conflict") {
    return NextResponse.json({ error: result.message }, { status: 409 });
  }
  if (result.status === "invalid") {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }
  if (result.status !== "ok") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, channel: result.channel });
}
