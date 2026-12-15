import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { checkSubscriptionRateLimit } from "@/features/channels/rate-limit";
import {
  subscribeToChannel,
  unsubscribeFromChannel,
} from "@/features/channels/subscriptions";
import type { SubscriptionMutationResult } from "@/features/channels/types";
import { isUuid } from "@/features/videos/utils";

function mapMutationResponse(result: SubscriptionMutationResult) {
  if (result.status === "ok") {
    return NextResponse.json({
      subscribed: result.subscribed,
      subscriberCount: result.subscriberCount,
    });
  }

  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }
  if (result.status === "self_subscribe") {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }
  if (result.status === "no_public_videos") {
    return NextResponse.json({ error: result.message }, { status: 409 });
  }
  if (result.status === "not_found") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }
  return NextResponse.json({ error: result.message }, { status: 500 });
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ channelId: string }> },
) {
  const { channelId } = await context.params;
  if (!isUuid(channelId.trim())) {
    return NextResponse.json({ error: "Channel not found." }, { status: 404 });
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Sign in to subscribe." },
      { status: 401 },
    );
  }

  const rate = checkSubscriptionRateLimit(userId);
  if (!rate.allowed) {
    return NextResponse.json({ error: rate.message }, { status: 429 });
  }

  const result = await subscribeToChannel(channelId);
  return mapMutationResponse(result);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ channelId: string }> },
) {
  const { channelId } = await context.params;
  if (!isUuid(channelId.trim())) {
    return NextResponse.json({ error: "Channel not found." }, { status: 404 });
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Sign in to update subscriptions." },
      { status: 401 },
    );
  }

  const rate = checkSubscriptionRateLimit(userId);
  if (!rate.allowed) {
    return NextResponse.json({ error: rate.message }, { status: 429 });
  }

  const result = await unsubscribeFromChannel(channelId);
  return mapMutationResponse(result);
}
