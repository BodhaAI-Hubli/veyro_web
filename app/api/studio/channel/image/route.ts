import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { deleteChannelImageObject, type ChannelImageKind } from "@/lib/b2";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function parseKind(raw: unknown): ChannelImageKind | null {
  if (raw === "avatar" || raw === "banner") return raw;
  return null;
}

export async function DELETE(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Authentication required." },
      { status: 401 },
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

  const kind =
    body && typeof body === "object" && !Array.isArray(body)
      ? parseKind((body as Record<string, unknown>).kind)
      : null;

  if (!kind) {
    return NextResponse.json(
      { success: false, error: "Image kind must be avatar or banner." },
      { status: 400 },
    );
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (!profile) {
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

    const { data: previousKey, error: rpcError } = await supabase.rpc(
      "clear_channel_image",
      { p_kind: kind },
    );

    if (rpcError) {
      if (rpcError.code === "PGRST202" || rpcError.code === "42883") {
        return NextResponse.json(
          {
            success: false,
            error:
              "Apply the latest channel database migration before removing channel images.",
          },
          { status: 503 },
        );
      }
      console.error("[VEYRO] clear_channel_image RPC failed:", rpcError.message);
      return NextResponse.json(
        { success: false, error: "Could not remove channel image." },
        { status: 500 },
      );
    }

    if (typeof previousKey === "string" && previousKey.trim()) {
      await deleteChannelImageObject(previousKey.trim()).catch((err) => {
        console.warn("[VEYRO] Channel image delete cleanup failed:", err);
      });
    }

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
      // Non-fatal
    }

    return NextResponse.json({ success: true, kind });
  } catch (error) {
    console.error("[VEYRO] Channel image removal failed:", error);
    return NextResponse.json(
      { success: false, error: "Could not remove channel image." },
      { status: 500 },
    );
  }
}
