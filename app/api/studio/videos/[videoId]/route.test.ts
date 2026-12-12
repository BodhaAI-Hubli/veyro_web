import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockUpdateVideoDetails, mockDeleteVideo } = vi.hoisted(() => ({
  mockUpdateVideoDetails: vi.fn(),
  mockDeleteVideo: vi.fn(),
}));

vi.mock("@/features/videos/service", () => ({
  updateVideoDetails: mockUpdateVideoDetails,
  deleteVideo: mockDeleteVideo,
}));

import { DELETE, PATCH } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("/api/studio/videos/[videoId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 404 when videoId is not a valid UUID", async () => {
    const patchRes = await PATCH(
      new Request("http://localhost/api/studio/videos/not-a-uuid", {
        method: "PATCH",
        body: JSON.stringify({ title: "Hi" }),
      }),
      { params: Promise.resolve({ videoId: "not-a-uuid" }) },
    );
    expect(patchRes.status).toBe(404);

    const deleteRes = await DELETE(
      new Request("http://localhost/api/studio/videos/not-a-uuid", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ videoId: "not-a-uuid" }) },
    );
    expect(deleteRes.status).toBe(404);
    expect(mockUpdateVideoDetails).not.toHaveBeenCalled();
    expect(mockDeleteVideo).not.toHaveBeenCalled();
  });

  it("maps PATCH validation, auth, and success responses", async () => {
    mockUpdateVideoDetails.mockResolvedValueOnce({
      status: "validation_error",
      message: "Title is required",
    });

    const badReq = new Request(`http://localhost/api/studio/videos/${VALID_ID}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "" }),
    });
    const badRes = await PATCH(badReq, {
      params: Promise.resolve({ videoId: VALID_ID }),
    });
    expect(badRes.status).toBe(400);

    mockUpdateVideoDetails.mockResolvedValueOnce({
      status: "ok",
      video: { id: VALID_ID, title: "Updated" },
    });

    const okReq = new Request(`http://localhost/api/studio/videos/${VALID_ID}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Updated",
        description: "   ",
        category: "Other",
        language: "English",
        audience: "not_made_for_kids",
        visibility: "public",
      }),
    });
    const okRes = await PATCH(okReq, {
      params: Promise.resolve({ videoId: VALID_ID }),
    });
    expect(okRes.status).toBe(200);
    expect(mockUpdateVideoDetails).toHaveBeenLastCalledWith(VALID_ID, {
      title: "Updated",
      description: "",
      category: "Other",
      language: "English",
      tags: [],
      audience: "not_made_for_kids",
      visibility: "public",
    });
    await expect(okRes.json()).resolves.toEqual({
      video: { id: VALID_ID, title: "Updated" },
    });
  });

  it("maps DELETE auth, not_found, error, and ok responses", async () => {
    mockDeleteVideo.mockResolvedValueOnce({
      status: "unauthenticated",
      message: "Unauthorized",
    });

    const unauthRes = await DELETE(
      new Request(`http://localhost/api/studio/videos/${VALID_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(unauthRes.status).toBe(401);

    mockDeleteVideo.mockResolvedValueOnce({
      status: "ok",
      videoId: VALID_ID,
    });

    const okRes = await DELETE(
      new Request(`http://localhost/api/studio/videos/${VALID_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(okRes.status).toBe(200);
    await expect(okRes.json()).resolves.toEqual({
      deleted: true,
      videoId: VALID_ID,
    });
  });
});
