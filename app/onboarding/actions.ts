"use server";

import { headers } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Rate limiting in-memory store for availability checks
type RateLimitRecord = {
  count: number;
  resetAt: number;
};

const availabilityRateLimitMap = new Map<string, RateLimitRecord>();

function checkRateLimit(key: string, limit = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const record = availabilityRateLimitMap.get(key);

  if (!record || now > record.resetAt) {
    availabilityRateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (record.count >= limit) {
    return false;
  }

  record.count++;
  return true;
}

async function getClientRateLimitKey(): Promise<string> {
  const { userId } = await auth();
  if (userId) return `user_${userId}`;

  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    const ip = forwarded
      ? forwarded.split(",")[0].trim()
      : headerList.get("x-real-ip") || "unknown_client";
    return `ip_${ip}`;
  } catch {
    return "anonymous_client";
  }
}

export type OnboardingFormState = {
  success?: boolean;
  error?: string;
  fieldErrors?: {
    username?: string;
    display_name?: string;
    channel_name?: string;
    handle?: string;
  };
};

export async function submitOnboarding(
  _prevState: OnboardingFormState,
  formData: FormData
): Promise<OnboardingFormState> {
  const { userId } = await auth();
  if (!userId) {
    return { error: "You must be signed in to complete onboarding." };
  }

  const username = (formData.get("username") as string | null)?.trim() ?? "";
  const display_name =
    (formData.get("display_name") as string | null)?.trim() ?? "";
  const channel_name =
    (formData.get("channel_name") as string | null)?.trim() ?? "";
  const handle = (formData.get("handle") as string | null)?.trim() ?? "";

  // Validate fields
  const fieldErrors: OnboardingFormState["fieldErrors"] = {};

  if (!username || !/^[a-z0-9_]+$/.test(username)) {
    fieldErrors.username =
      "Username must be lowercase letters, numbers, or underscores only.";
  }
  if (!display_name || display_name.length > 50) {
    fieldErrors.display_name =
      "Display name is required and must be 50 characters or fewer.";
  }
  if (!channel_name || channel_name.length > 100) {
    fieldErrors.channel_name =
      "Channel name is required and must be 100 characters or fewer.";
  }
  if (!handle || !/^[a-z0-9._-]{3,30}$/.test(handle)) {
    fieldErrors.handle =
      "Handle must be 3–30 characters: lowercase letters, numbers, dots, underscores, or hyphens.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors };
  }

  try {
    const supabase = await createServerSupabaseClient();

    // Insert profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .insert({ clerk_user_id: userId, username, display_name })
      .select("id")
      .single();

    if (profileError) {
      if (profileError.code === "23505") {
        // Unique violation — figure out which field
        if (profileError.message.includes("username")) {
          return { fieldErrors: { username: "This username is already taken." } };
        }
        return { error: "An account with this information already exists." };
      }
      throw profileError;
    }

    // Insert channel
    const { error: channelError } = await supabase
      .from("channels")
      .insert({ profile_id: profile.id, channel_name, handle });

    if (channelError) {
      if (channelError.code === "23505") {
        if (channelError.message.includes("handle")) {
          return { fieldErrors: { handle: "This handle is already taken." } };
        }
        return { error: "A channel with this information already exists." };
      }
      throw channelError;
    }

    return { success: true };
  } catch (err) {
    console.error("[onboarding/actions] submitOnboarding error:", err);
    return {
      error:
        "Something went wrong while setting up your account. Please try again.",
    };
  }
}

/** Check username availability (called on blur, rate-limited to 20/min). */
export async function checkUsernameAvailable(
  username: string
): Promise<{ available: boolean; error?: string }> {
  if (!username || !/^[a-z0-9_]+$/.test(username)) {
    return { available: false };
  }

  const clientKey = await getClientRateLimitKey();
  if (!checkRateLimit(`username_${clientKey}`, 20, 60_000)) {
    return { available: false, error: "Too many checks. Please wait a minute." };
  }

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  return { available: !data };
}

/** Check handle availability (called on blur, rate-limited to 20/min). */
export async function checkHandleAvailable(
  handle: string
): Promise<{ available: boolean; error?: string }> {
  if (!handle || !/^[a-z0-9._-]{3,30}$/.test(handle)) {
    return { available: false };
  }

  const clientKey = await getClientRateLimitKey();
  if (!checkRateLimit(`handle_${clientKey}`, 20, 60_000)) {
    return { available: false, error: "Too many checks. Please wait a minute." };
  }

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("channels")
    .select("id")
    .eq("handle", handle)
    .maybeSingle();
  return { available: !data };
}
