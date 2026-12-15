import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

import SubscribeButton from "./SubscribeButton";

describe("components/channels/SubscribeButton", () => {
  it("renders nothing when viewing own channel", () => {
    const html = renderToStaticMarkup(
      <SubscribeButton
        channelId="ch-1"
        initialSubscribed={false}
        initialSubscriberCount={12}
        isSignedIn
        isOwnChannel
      />,
    );

    expect(html).toBe("");
  });

  it("renders Subscribe state and formatted count for signed-out viewers", () => {
    const html = renderToStaticMarkup(
      <SubscribeButton
        channelId="ch-1"
        initialSubscribed={false}
        initialSubscriberCount={1500}
        isSignedIn={false}
        isOwnChannel={false}
      />,
    );

    expect(html).toContain("1.5K subscribers");
    expect(html).toContain("Subscribe");
    expect(html).not.toContain("Subscribed");
  });

  it("renders Subscribed state for signed-in subscribed viewers", () => {
    const html = renderToStaticMarkup(
      <SubscribeButton
        channelId="ch-1"
        initialSubscribed
        initialSubscriberCount={42}
        isSignedIn
        isOwnChannel={false}
        showSubscriberCount={false}
      />,
    );

    expect(html).toContain("Subscribed");
    expect(html).toContain('aria-pressed="true"');
  });
});
