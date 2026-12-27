import { NextResponse } from "next/server";
import { parseRegionCookie } from "@/components/local/region-cookie";
import { getPublicShorts } from "@/features/videos/service";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const page = url.searchParams.get("page");
  const limit = url.searchParams.get("limit") ?? url.searchParams.get("pageSize");
  const regionParam = url.searchParams.get("region");
  const excludeParam = url.searchParams.get("exclude");
  const region =
    regionParam ?? parseRegionCookie(request.headers.get("cookie") ?? undefined);
  const excludeIds = excludeParam
    ? excludeParam
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : undefined;

  const result = await getPublicShorts({
    page,
    pageSize: limit,
    ...(region ? { region } : {}),
    ...(excludeIds && excludeIds.length > 0 ? { excludeIds } : {}),
  });

  if (result.status !== "ok") {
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
