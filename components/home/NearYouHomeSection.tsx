import { cookies } from "next/headers";
import NearYouShelf from "@/components/local/NearYouShelf";
import { REGION_COOKIE_NAME, parseRegionCookie } from "@/components/local/region-cookie";
import { normalizeSearchQuery } from "@/features/videos";
import { getNearYouVideos } from "@/features/videos/service";

export default async function NearYouHomeSection({
  searchParams,
}: {
  searchParams?: Promise<{ search?: string | string[] }>;
}) {
  const resolved = searchParams ? await searchParams : undefined;
  const rawSearch = Array.isArray(resolved?.search)
    ? resolved.search[0]
    : resolved?.search;
  const searchQuery = normalizeSearchQuery(rawSearch ?? "");

  if (searchQuery) {
    return null;
  }

  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(REGION_COOKIE_NAME)?.value;
  const regionSlug = cookieValue
    ? parseRegionCookie(`${REGION_COOKIE_NAME}=${encodeURIComponent(cookieValue)}`)
    : null;

  if (!regionSlug) {
    return <NearYouShelf region={null} result={null} />;
  }

  const result = await getNearYouVideos(regionSlug, 4);
  return <NearYouShelf region={regionSlug} result={result} />;
}
