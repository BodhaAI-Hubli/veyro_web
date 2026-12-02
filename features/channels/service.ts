import { cacheLife } from "next/cache";
import { publicSupabase } from "@/lib/supabase/public";
import type { Channel } from "./types";

/**
 * Fetch a public channel by its unique handle (`^[a-z0-9._-]{3,30}$`).
 * Queries only public fields; never reads private profile columns.
 */
export async function getChannelByHandle(
  handle: string,
): Promise<Channel | null> {
  "use cache";
  cacheLife("minutes");

  const normalized = handle.trim().toLowerCase();
  if (!normalized) return null;

  const { data, error } = await publicSupabase
    .from("channels")
    .select(
      "id, profile_id, channel_name, handle, description, avatar_url, banner_url, subscriber_count",
    )
    .eq("handle", normalized)
    .maybeSingle();

  if (error) {
    console.error("VEYRO channel lookup failed:", error.message);
    return null;
  }

  return (data as Channel | null) ?? null;
}
