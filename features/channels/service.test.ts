import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockMaybeSingle, mockEq, mockSelect, mockFrom } = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  return {
    mockMaybeSingle: maybeSingle,
    mockEq: eq,
    mockSelect: select,
    mockFrom: from,
  };
});

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
}));

vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: {
    from: mockFrom,
  },
}));

import { getChannelByHandle } from "./service";

describe("features/channels/service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null immediately for blank handles", async () => {
    const result = await getChannelByHandle("   ");
    expect(result).toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("queries channels with normalized handle", async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: "ch-1",
        profile_id: "pr-1",
        channel_name: "Veyro Lab",
        handle: "veyro.lab",
        description: null,
        avatar_url: null,
        banner_url: null,
        subscriber_count: 12,
      },
      error: null,
    });

    const result = await getChannelByHandle("  Veyro.Lab ");

    expect(mockFrom).toHaveBeenCalledWith("channels");
    expect(mockSelect).toHaveBeenCalled();
    expect(mockEq).toHaveBeenCalledWith("handle", "veyro.lab");
    expect(result?.handle).toBe("veyro.lab");
  });
});
