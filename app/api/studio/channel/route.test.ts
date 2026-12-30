import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/b2", () => ({
  MAX_VIDEO_SIZE: 100 * 1024 * 1024,
}));

const {
  mockUpdateChannelDefaults,
  mockUpdateChannelRegion,
  mockAuth,
  mockCreateServerSupabaseClient,
} = vi.hoisted(() => ({
  mockUpdateChannelDefaults: vi.fn(),
  mockUpdateChannelRegion: vi.fn(),
  mockAuth: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
}));

vi.mock("@/features/channels/service", () => ({
  updateChannelDefaults: mockUpdateChannelDefaults,
  updateChannelRegion: mockUpdateChannelRegion,
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

import { PATCH as patchChannel } from "./route";
import { POST as initializeUpload } from "@/app/api/studio/upload/initialize/route";

describe("PATCH /api/studio/channel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 on malformed JSON", async () => {
    const req = new Request("http://localhost/api/studio/channel", {
      method: "PATCH",
      body: "{bad",
    });

    const res = await patchChannel(req);
    expect(res.status).toBe(400);
  });

  it("returns 401, 400, 404, and 200 matching service statuses", async () => {
    mockUpdateChannelRegion.mockResolvedValueOnce({
      status: "unauthenticated",
      message: "Sign in",
    });
    const r401 = await patchChannel(
      new Request("http://localhost/api/studio/channel", {
        method: "PATCH",
        body: JSON.stringify({ region: "mysuru" }),
      }),
    );
    expect(r401.status).toBe(401);

    mockUpdateChannelRegion.mockResolvedValueOnce({
      status: "invalid",
      message: "Please choose a valid Karnataka district.",
    });
    const r400 = await patchChannel(
      new Request("http://localhost/api/studio/channel", {
        method: "PATCH",
        body: JSON.stringify({ region: "mumbai" }),
      }),
    );
    expect(r400.status).toBe(400);

    mockUpdateChannelRegion.mockResolvedValueOnce({
      status: "no_channel",
      message: "Create a channel first.",
    });
    const r404 = await patchChannel(
      new Request("http://localhost/api/studio/channel", {
        method: "PATCH",
        body: JSON.stringify({ region: "mysuru" }),
      }),
    );
    expect(r404.status).toBe(404);

    mockUpdateChannelRegion.mockResolvedValueOnce({
      status: "ok",
      channelId: "ch-1",
      region: "mysuru",
    });
    const r200 = await patchChannel(
      new Request("http://localhost/api/studio/channel", {
        method: "PATCH",
        body: JSON.stringify({ region: "mysuru" }),
      }),
    );
    expect(r200.status).toBe(200);
    await expect(r200.json()).resolves.toEqual({
      ok: true,
      channelId: "ch-1",
      region: "mysuru",
    });
  });

  it("updates channel area and primary_category via updateChannelDefaults", async () => {
    mockUpdateChannelDefaults.mockResolvedValueOnce({
      status: "invalid",
      message: "Selected area is not in Hubli-Dharwad list.",
    });
    const badArea = await patchChannel(
      new Request("http://localhost/api/studio/channel", {
        method: "PATCH",
        body: JSON.stringify({ area: "mumbai" }),
      }),
    );
    expect(badArea.status).toBe(400);

    mockUpdateChannelDefaults.mockResolvedValueOnce({
      status: "ok",
      channelId: "ch-1",
      region: "dharwad",
      area: "saptapur",
      primary_category: "food-street-eats",
    });
    const okRes = await patchChannel(
      new Request("http://localhost/api/studio/channel", {
        method: "PATCH",
        body: JSON.stringify({
          region: "dharwad",
          area: "saptapur",
          primary_category: "food-street-eats",
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    await expect(okRes.json()).resolves.toEqual({
      ok: true,
      channelId: "ch-1",
      region: "dharwad",
      area: "saptapur",
      primary_category: "food-street-eats",
    });
  });

  it("rejects arbitrary external avatar_url or banner_url with 400", async () => {
    const res = await patchChannel(
      new Request("http://localhost/api/studio/channel", {
        method: "PATCH",
        body: JSON.stringify({ avatar_url: "https://evil.example/x.jpg" }),
      }),
    );
    expect(res.status).toBe(400);
    expect(mockUpdateChannelDefaults).not.toHaveBeenCalled();
    expect(mockUpdateChannelRegion).not.toHaveBeenCalled();
  });
});

describe("POST /api/studio/upload/initialize region validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-Karnataka district slugs with 400 before creating a draft", async () => {
    mockAuth.mockResolvedValueOnce({ userId: "user_123" });

    const req = new Request("http://localhost/api/studio/upload/initialize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Local documentary",
        description: "",
        category: "Other",
        language: "Kannada",
        originalFilename: "clip.mp4",
        mimeType: "video/mp4",
        fileSizeBytes: 1024 * 1024,
        audience: "not_made_for_kids",
        visibility: "public",
        tags: [],
        region: "chennai",
      }),
    });

    const res = await initializeUpload(req);
    expect(res.status).toBe(400);
    expect(mockCreateServerSupabaseClient).not.toHaveBeenCalled();
  });
});
