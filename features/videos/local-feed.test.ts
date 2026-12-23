import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockFrom } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
}));

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: {
    from: mockFrom,
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: null })),
}));

import { getLocalFeed, getNearYouVideos } from "./service";

interface MockVideoRow {
  id: string;
  title: string;
  status: string;
  visibility: string;
  region: string | null;
  is_short: boolean;
  created_at: string;
  description: string;
  category: string;
  language: string;
  tags: string[];
  thumbnail_url: string | null;
  thumbnail_storage_key: string | null;
  view_count: number;
  like_count: number;
  channels: { channel_name: string; handle: string; avatar_url: string | null };
}

function makeRow(
  id: string,
  region: string,
  createdAt: string,
): MockVideoRow {
  return {
    id,
    title: `Video ${id}`,
    status: "ready",
    visibility: "public",
    region,
    is_short: false,
    created_at: createdAt,
    description: "",
    category: "Culture",
    language: "Kannada",
    tags: [],
    thumbnail_url: null,
    thumbnail_storage_key: null,
    view_count: 10,
    like_count: 2,
    channels: {
      channel_name: "Karnataka Creator",
      handle: "karnataka",
      avatar_url: null,
    },
  };
}

function setupVideosMock(allRows: MockVideoRow[], recordedLimits: number[] = []) {
  mockFrom.mockImplementation((table: string) => {
    if (table !== "videos") {
      throw new Error(`Unexpected table ${table}`);
    }

    const eqFilters: Array<[string, unknown]> = [];
    let inFilter: { column: string; values: unknown[] } | null = null;

    const builder = {
      select: () => builder,
      eq: (column: string, value: unknown) => {
        eqFilters.push([column, value]);
        return builder;
      },
      in: (column: string, values: unknown[]) => {
        inFilter = { column, values };
        return builder;
      },
      order: () => builder,
      limit: async (limitCount: number) => {
        recordedLimits.push(limitCount);

        const filtered = allRows
          .filter((row) =>
            eqFilters.every(([col, val]) => row[col as keyof MockVideoRow] === val),
          )
          .filter((row) => {
            if (!inFilter) return true;
            return inFilter.values.includes(
              row[inFilter.column as keyof MockVideoRow],
            );
          })
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, limitCount);

        return { data: filtered, error: null };
      },
    };

    return builder;
  });
}

describe("features/videos/service local feed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty without querying Supabase when region is invalid or unset", async () => {
    const res1 = await getLocalFeed(null);
    const res2 = await getLocalFeed("mumbai");

    expect(res1.region).toBeNull();
    expect(res1.videos).toEqual([]);
    expect(res2.region).toBeNull();
    expect(res2.videos).toEqual([]);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("orders district -> neighbor -> rest of Karnataka and includes both regular videos and Shorts", async () => {
    const rows = [
      makeRow("v-karnataka", "belagavi", "2026-12-20T12:00:00.000Z"),
      makeRow("v-neighbor", "mandya", "2026-12-20T11:00:00.000Z"),
      makeRow("v-district", "mysuru", "2026-12-19T09:00:00.000Z"),
      {
        ...makeRow("v-short", "mysuru", "2026-12-21T09:00:00.000Z"),
        is_short: true,
      },
      {
        ...makeRow("v-private", "mysuru", "2026-12-21T08:00:00.000Z"),
        visibility: "private",
      },
    ];

    setupVideosMock(rows);

    const result = await getLocalFeed("mysuru", { page: 1, pageSize: 12 });

    expect(result.region).toBe("mysuru");
    expect(result.loadError).toBe(false);
    expect(result.videos.map((v) => v.id)).toEqual([
      "v-short",
      "v-district",
      "v-neighbor",
      "v-karnataka",
    ]);
    expect(result.videos.map((v) => v.localTier)).toEqual([
      "district",
      "district",
      "neighbor",
      "karnataka",
    ]);
    expect(result.tierCounts).toEqual({
      district: 2,
      neighbor: 1,
      karnataka: 1,
    });
    expect(result.hasMore).toBe(false);
  });

  it("returns an honest empty state when all three tiers have no local videos", async () => {
    setupVideosMock([]);

    const result = await getNearYouVideos("kodagu", 4);
    expect(result.region).toBe("kodagu");
    expect(result.videos).toEqual([]);
    expect(result.loadError).toBe(false);
    expect(result.tierCounts).toEqual({
      district: 0,
      neighbor: 0,
      karnataka: 0,
    });
  });

  it("clamps pageSize to 20 and reports hasMore cleanly across pages", async () => {
    const manyRows = Array.from({ length: 25 }, (_, i) =>
      makeRow(
        `v-${i + 1}`,
        "mysuru",
        `2026-12-${String(25 - i).padStart(2, "0")}T10:00:00.000Z`,
      ),
    );
    const recordedLimits: number[] = [];
    setupVideosMock(manyRows, recordedLimits);

    const page1 = await getLocalFeed("mysuru", { page: 1, pageSize: 50 });
    expect(page1.videos).toHaveLength(20);
    expect(page1.hasMore).toBe(true);
    expect(recordedLimits.every((limit) => limit <= 21)).toBe(true);

    const page2 = await getLocalFeed("mysuru", { page: 2, pageSize: 20 });
    expect(page2.videos).toHaveLength(5);
    expect(page2.hasMore).toBe(false);
  });
});
