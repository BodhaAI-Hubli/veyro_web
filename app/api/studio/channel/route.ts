import { NextResponse } from "next/server";
import {
  updateChannelDefaults,
  updateChannelRegion,
} from "@/features/channels/service";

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

  const record =
    typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;

  if (
    record &&
    (Object.prototype.hasOwnProperty.call(record, "avatar_url") ||
      Object.prototype.hasOwnProperty.call(record, "banner_url") ||
      Object.prototype.hasOwnProperty.call(record, "avatar_storage_key") ||
      Object.prototype.hasOwnProperty.call(record, "banner_storage_key"))
  ) {
    return NextResponse.json(
      { error: "Channel images must be uploaded through the image uploader." },
      { status: 400 },
    );
  }

  const hasLocalDefaults =
    record !== null &&
    (Object.prototype.hasOwnProperty.call(record, "area") ||
      Object.prototype.hasOwnProperty.call(record, "primary_category"));

  if (hasLocalDefaults && record) {
    const result = await updateChannelDefaults({
      region: record.region,
      area: record.area,
      primary_category: record.primary_category,
    });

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
      area: result.area,
      primary_category: result.primary_category,
    });
  }

  const rawRegion = record ? record.region : undefined;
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
