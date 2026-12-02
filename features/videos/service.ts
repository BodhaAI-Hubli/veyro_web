import { cacheLife } from "next/cache";
import { publicSupabase } from "@/lib/supabase/public";
import type {
  PublicVideoRow,
  SearchVideosOptions,
  VideoQueryResult,
} from "./types";
import { normalizeSearchQuery, toFeedVideo } from "./utils";

/**
 * Fetch the public home video feed via the anonymous Supabase client.
 * Preserves the exact query behavior of the original HomeFeed component
 * while centralizing data access in the videos feature service.
 */
export async function getPublicVideos(limit = 10): Promise<VideoQueryResult> {
  "use cache";
  cacheLife("minutes");

  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));

  const { data, error } = await publicSupabase
    .from("videos")
    .select("id, title, status, visibility")
    .limit(safeLimit);

  if (error) {
    console.error("VEYRO feed query failed:", error.message);
    return { videos: [], loadError: true };
  }

  const rows = (data ?? []) as PublicVideoRow[];

  return {
    videos: rows.map(toFeedVideo),
    loadError: false,
  };
}

/**
 * Search public videos by title. Falls back to the default public feed
 * when the search query is empty.
 */
export async function searchVideos(
  rawQuery: string,
  options: SearchVideosOptions = {},
): Promise<VideoQueryResult> {
  "use cache";
  cacheLife("minutes");

  const query = normalizeSearchQuery(rawQuery);
  const limit = Math.max(1, Math.min(50, Math.floor(options.limit ?? 20)));

  if (!query) {
    return getPublicVideos(limit);
  }

  const { data, error } = await publicSupabase
    .from("videos")
    .select("id, title, status, visibility")
    .ilike("title", `%${query}%`)
    .limit(limit);

  if (error) {
    console.error("VEYRO video search failed:", error.message);
    return { videos: [], loadError: true };
  }

  const rows = (data ?? []) as PublicVideoRow[];

  return {
    videos: rows.map(toFeedVideo),
    loadError: false,
  };
}
