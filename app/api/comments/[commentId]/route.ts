import { NextResponse } from "next/server";
import { deleteVideoComment } from "@/features/comments/service";
import { isUuid } from "@/features/videos/utils";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ commentId: string }> },
) {
  const { commentId } = await context.params;
  if (!isUuid(commentId.trim())) {
    return NextResponse.json({ error: "Comment not found." }, { status: 404 });
  }

  const result = await deleteVideoComment(commentId);

  if (result.status === "ok") {
    return NextResponse.json({
      deleted: true,
      commentId: result.commentId,
      videoId: result.videoId,
      commentCount: result.commentCount,
    });
  }

  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }
  if (result.status === "no_profile") {
    return NextResponse.json(
      { error: result.message, onboardingUrl: "/onboarding" },
      { status: 409 },
    );
  }
  if (result.status === "forbidden") {
    return NextResponse.json({ error: result.message }, { status: 403 });
  }
  if (result.status === "not_found") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }
  return NextResponse.json({ error: result.message }, { status: 500 });
}
