import { NextResponse } from "next/server";
import { getPublicShorts } from "@/features/videos/service";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const page = url.searchParams.get("page");
  const limit = url.searchParams.get("limit") ?? url.searchParams.get("pageSize");

  const result = await getPublicShorts({
    page,
    pageSize: limit,
  });

  if (result.status === "error") {
    return NextResponse.json(
      { error: "Could not load Shorts." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      shorts: result.shorts,
      page: result.page,
      pageSize: result.pageSize,
      hasMore: result.hasMore,
      isSignedIn: result.isSignedIn,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
