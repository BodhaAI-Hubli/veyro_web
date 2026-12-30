import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockBulkUpdate, mockBulkDelete } = vi.hoisted(() => ({
  mockBulkUpdate: vi.fn(),
  mockBulkDelete: vi.fn(),
}));

vi.mock("@/features/videos/studio-content", () => ({
  bulkUpdateVideoVisibility: mockBulkUpdate,
  bulkDeleteVideos: mockBulkDelete,
}));

import { DELETE, PATCH } from "./route";

describe("/api/studio/videos/bulk", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps bulk visibility PATCH responses", async () => {
    mockBulkUpdate.mockResolvedValueOnce({
      status: "ok",
      updatedCount: 2,
      visibility: "unlisted",
    });

    const res = await PATCH(
      new Request("http://localhost/api/studio/videos/bulk", {
        method: "PATCH",
        body: JSON.stringify({ videoIds: ["v1", "v2"], visibility: "unlisted" }),
      }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      updatedCount: 2,
      visibility: "unlisted",
    });

    mockBulkUpdate.mockResolvedValueOnce({
      status: "invalid",
      message: "Invalid visibility",
    });
    expect(
      (
        await PATCH(
          new Request("http://localhost/api/studio/videos/bulk", {
            method: "PATCH",
            body: JSON.stringify({ videoIds: [], visibility: "deleted" }),
          }),
        )
      ).status,
    ).toBe(400);
  });

  it("reports partial failures honestly on bulk DELETE", async () => {
    mockBulkDelete.mockResolvedValueOnce({
      status: "ok",
      deletedCount: 1,
      failedCount: 1,
      results: [
        { videoId: "v1", ok: true },
        { videoId: "v2", ok: false, error: "Could not delete" },
      ],
    });

    const res = await DELETE(
      new Request("http://localhost/api/studio/videos/bulk", {
        method: "DELETE",
        body: JSON.stringify({ videoIds: ["v1", "v2"] }),
      }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: false,
      deletedCount: 1,
      failedCount: 1,
      results: [
        { videoId: "v1", ok: true },
        { videoId: "v2", ok: false, error: "Could not delete" },
      ],
    });
  });
});
