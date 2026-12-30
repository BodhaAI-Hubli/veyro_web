import { NextResponse } from "next/server";
import { checkStudioHandleAvailable } from "@/features/channels/customization";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const handle = url.searchParams.get("handle") ?? "";
  const result = await checkStudioHandleAvailable(handle);

  if (!result.ok) {
    return NextResponse.json(
      { available: false, error: result.message },
      { status: 400 },
    );
  }

  return NextResponse.json({ available: result.available });
}
