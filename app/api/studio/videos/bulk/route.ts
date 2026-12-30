import { NextResponse } from "next/server";
import {
  bulkDeleteVideos,
  bulkUpdateVideoVisibility,
} from "@/features/videos/studio-content";

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const record =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  const result = await bulkUpdateVideoVisibility(
    record.videoIds,
    record.visibility,
  );

  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }
  if (result.status === "invalid") {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }
  if (result.status !== "ok") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    updatedCount: result.updatedCount,
    visibility: result.visibility,
  });
}

export async function DELETE(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const record =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  const result = await bulkDeleteVideos(record.videoIds);

  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }
  if (result.status === "invalid") {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }
  if (result.status !== "ok") {
    return NextResponse.json({ error: "Could not delete selected items." }, { status: 500 });
  }

  return NextResponse.json({
    ok: result.failedCount === 0,
    deletedCount: result.deletedCount,
    failedCount: result.failedCount,
    results: result.results,
  });
}
