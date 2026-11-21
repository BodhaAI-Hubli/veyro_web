import { createClient } from "@supabase/supabase-js";
import { auth } from "@clerk/nextjs/server";

export async function createServerSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase environment variables.");
  }

  return createClient(url, key, {
    accessToken: async () => {
      const { getToken, userId } = await auth();

      if (!userId) {
        throw new Error("Authentication required.");
      }

      // Use the native Clerk-Supabase integration.
      const token = await getToken();

      if (!token) {
        throw new Error("Unable to retrieve Clerk session token.");
      }

      return token;
    },

    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
