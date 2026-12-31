import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  deleteChannelImageObject,
  getMaxChannelImageSize,
  isAllowedThumbnailType,
  normalizeMimeType,
  promoteChannelImageObject,
  readStorageObjectHeaderBytes,
  resolveVerifiedChannelImageDestination,
  verifyChannelImageObject,
  type ChannelImageKind,
} from "@/lib/b2";
import {
  detectImageMimeFromMagicBytes,
  resolveChannelImageUrl,
} from "@/features/channels/image-url";
import { checkChannelImageRateLimit } from "@/features/channels/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function parseKind(raw: unknown): ChannelImageKind | null {
  if (raw === "avatar" || raw === "banner") return raw;
  return null;
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Authentication required." },
      { status: 401 },
    );
  }

  const rate = checkChannelImageRateLimit(userId);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: rate.message },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { success: false, error: "Invalid image completion request." },
      { status: 400 },
    );
  }

  const record = body as Record<string, unknown>;
  const kind = parseKind(record.kind);
  const pendingKey =
    typeof record.storageKey === "string" ? record.storageKey.trim() : "";

  if (!kind || !pendingKey) {
    return NextResponse.json(
      { success: false, error: "Image kind and storageKey are required." },
      { status: 400 },
    );
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { success: false, error: "Creator profile not found." },
        { status: 403 },
      );
    }

    const { data: channel } = await supabase
      .from("channels")
      .select("id, handle")
      .eq("profile_id", profile.id)
      .maybeSingle();

    if (!channel) {
      return NextResponse.json(
        { success: false, error: "Channel not found." },
        { status: 404 },
      );
    }

    const destinationKey = resolveVerifiedChannelImageDestination(
      pendingKey,
      profile.id,
      kind,
    );
    if (!destinationKey) {
      return NextResponse.json(
        { success: false, error: "Invalid or unauthorized image storage key." },
        { status: 400 },
      );
    }

    const maxBytes = getMaxChannelImageSize(kind);
    const head = await verifyChannelImageObject(pendingKey);
    const headMime = head.contentType ? normalizeMimeType(head.contentType) : "";

    if (
      head.contentLength === null ||
      head.contentLength <= 0 ||
      head.contentLength > maxBytes ||
      !isAllowedThumbnailType(headMime)
    ) {
      await deleteChannelImageObject(pendingKey).catch(() => undefined);
      return NextResponse.json(
        {
          success: false,
          error: `Uploaded ${kind} failed MIME or ${maxBytes / (1024 * 1024)} MB size check.`,
        },
        { status: 400 },
      );
    }

    const headerBytes = await readStorageObjectHeaderBytes(pendingKey, 12);
    const detectedMime = detectImageMimeFromMagicBytes(headerBytes);

    if (!detectedMime || detectedMime !== headMime) {
      await deleteChannelImageObject(pendingKey).catch(() => undefined);
      return NextResponse.json(
        {
          success: false,
          error:
            "Uploaded file content does not match a valid JPEG, PNG, or WebP image.",
        },
        { status: 400 },
      );
    }

    await promoteChannelImageObject(pendingKey, destinationKey, headMime);

    const { data: previousKey, error: rpcError } = await supabase.rpc(
      "set_channel_image",
      {
        p_kind: kind,
        p_storage_key: destinationKey,
      },
    );

    if (rpcError) {
      await deleteChannelImageObject(destinationKey).catch(() => undefined);
      if (rpcError.code === "PGRST202" || rpcError.code === "42883") {
        return NextResponse.json(
          {
            success: false,
            error:
              "Apply the latest channel database migration before uploading channel images.",
          },
          { status: 503 },
        );
      }
      console.error("[VEYRO] set_channel_image RPC failed:", rpcError.message);
      return NextResponse.json(
        { success: false, error: "Could not save channel image." },
        { status: 500 },
      );
    }

    if (
      typeof previousKey === "string" &&
      previousKey.trim() &&
      previousKey.trim() !== destinationKey
    ) {
      await deleteChannelImageObject(previousKey.trim()).catch((err) => {
        console.warn("[VEYRO] Old channel image cleanup failed:", err);
      });
    }

    const resolvedUrl = resolveChannelImageUrl(destinationKey, null);

    try {
      revalidateTag("public-channels", { expire: 0 });
      revalidateTag("creators", { expire: 0 });
      revalidateTag("public-videos", { expire: 0 });
      if (channel.handle) {
        revalidateTag(`channel-${channel.handle}`, { expire: 0 });
        revalidatePath(`/channel/${channel.handle}`);
      }
      revalidatePath("/creators");
      revalidatePath("/studio");
      revalidatePath("/studio/customization");
    } catch {
      // Cache revalidation failure is non-fatal after successful persistence.
    }

    return NextResponse.json({
      success: true,
      kind,
      storageKey: destinationKey,
      imageUrl: resolvedUrl,
    });
  } catch (error) {
    console.error("[VEYRO] Channel image completion failed:", error);
    return NextResponse.json(
      { success: false, error: "Could not finalize channel image." },
      { status: 500 },
    );
  }
}
