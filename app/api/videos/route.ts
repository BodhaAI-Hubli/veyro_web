import { NextResponse } from "next/server";
import { getLatestPublicVideos } from "@/features/videos/service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawPage = Number(searchParams.get("page") ?? "1");
  const rawLimit = Number(searchParams.get("limit") ?? "20");

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(20, Math.floor(rawLimit))
      : 20;

  const result = await getLatestPublicVideos({ page, pageSize });

  if (result.loadError) {
    return NextResponse.json(
      { error: "Could not load videos right now." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    {
      videos: result.videos,
      page: result.page,
      pageSize: result.pageSize,
      hasMore: result.hasMore,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
