export interface CommentAuthor {
  channel_name: string;
  handle: string | null;
  avatar_url: string | null;
}

export interface VideoComment {
  id: string;
  video_id: string;
  body: string;
  created_at: string;
  author: CommentAuthor;
  isAuthor: boolean;
  canDelete: boolean;
}

export interface ListVideoCommentsResult {
  status: "ok" | "not_found" | "error";
  comments: VideoComment[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  commentsEnabled: boolean;
  isVideoOwner: boolean;
}

export type CreateCommentResult =
  | { status: "ok"; comment: VideoComment; commentCount: number }
  | {
      status:
        | "unauthenticated"
        | "no_profile"
        | "validation_error"
        | "comments_disabled"
        | "not_found"
        | "rate_limited"
        | "error";
      message: string;
    };

export type DeleteCommentResult =
  | { status: "ok"; commentId: string; videoId: string; commentCount: number }
  | {
      status:
        | "unauthenticated"
        | "no_profile"
        | "forbidden"
        | "not_found"
        | "error";
      message: string;
    };
