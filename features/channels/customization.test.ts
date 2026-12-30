import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

import {
  validateChannelHandle,
  validateCustomizationInput,
} from "./customization";

describe("channel customization validation", () => {
  it("validates handle regex consistently with onboarding", () => {
    expect(validateChannelHandle("@hubli.bites_1")).toEqual({
      ok: true,
      handle: "hubli.bites_1",
    });
    expect(validateChannelHandle("ab").ok).toBe(false);
    expect(validateChannelHandle("bad handle!").ok).toBe(false);
  });

  it("rejects admin-only and arbitrary image URL fields", () => {
    const base = {
      channel_name: "Hubli Bites",
      handle: "hublibites",
      description: "Food & stories",
      area: "saptapur",
      primary_category: "food-street-eats",
      featured_video_id: null,
    };

    expect(validateCustomizationInput(base).ok).toBe(true);
    expect(
      validateCustomizationInput({ ...base, is_verified_local: true }).ok,
    ).toBe(false);
    expect(
      validateCustomizationInput({
        ...base,
        avatar_url: "https://evil.example/a.png",
      }).ok,
    ).toBe(false);
    expect(
      validateCustomizationInput({
        ...base,
        banner_storage_key: "channel-images/other/banner/x.webp",
      }).ok,
    ).toBe(false);
    expect(
      validateCustomizationInput({
        ...base,
        featured_video_id: "not-a-uuid",
      }).ok,
    ).toBe(false);
  });
});
