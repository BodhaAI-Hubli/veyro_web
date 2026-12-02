/**
 * Safe public view projection (`public_profiles` view).
 * Never select private PII columns (`date_of_birth`, `gender`, `country`,
 * `first_name`, `last_name`) from client code or public pages.
 */
export interface PublicProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  banner_url: string | null;
  bio: string | null;
}

/** Full authenticated profile row (server-side / owner context only). */
export interface Profile extends PublicProfile {
  clerk_user_id: string;
  date_of_birth?: string | null;
  gender?: string | null;
  country?: string | null;
  first_name?: string | null;
  last_name?: string | null;
}

export interface OnboardingInput {
  username: string;
  displayName: string;
  channelName: string;
  handle: string;
}

export interface AuthSessionSummary {
  userId: string;
  hasProfile: boolean;
}

export const USERNAME_PATTERN = /^[a-z0-9_]+$/;
export const HANDLE_PATTERN = /^[a-z0-9._-]{3,30}$/;
