import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

import LikeButton from "./LikeButton";

describe("components/watch/LikeButton", () => {
  it("renders Indian compact like count and unpressed state when signed out", () => {
    const html = renderToStaticMarkup(
      <LikeButton
        videoId="vid-1"
        initialLiked={false}
        initialLikeCount={340_000}
        isSignedIn={false}
      />,
    );

    expect(html).toContain("3.4L");
    expect(html).not.toContain('aria-pressed="true"');
  });

  it("renders aria-pressed=true when signed in and liked", () => {
    const html = renderToStaticMarkup(
      <LikeButton
        videoId="vid-1"
        initialLiked
        initialLikeCount={1_200}
        isSignedIn
      />,
    );

    expect(html).toContain("1.2K");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-label="Unlike video"');
    expect(html).toContain("border-veyro-coral");
    expect(html).toContain("fill-veyro-coral");
  });
});
