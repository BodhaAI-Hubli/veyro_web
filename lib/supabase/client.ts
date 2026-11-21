"use client";

import { createClient } from "@supabase/supabase-js";
import { useSession } from "@clerk/nextjs";
import { useMemo } from "react";

/**
 * Client-side Supabase hook authenticated via Clerk's native third-party auth.
 * Uses the Clerk session token so RLS policies (auth.jwt()->>'sub') work.
 *
 * NEVER use the service role key here — anon key only.
 */
export function useSupabaseClient() {
  const { session } = useSession();

  return useMemo(
    () =>
      createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          auth: { persistSession: false },
          accessToken: async () => session?.getToken() ?? null,
        }
      ),
    [session]
  );
}
