import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TimeAgo from "./TimeAgo";

describe("components/ui/TimeAgo", () => {
  it("renders a deterministic UTC date inside <time> on SSR / first render", () => {
    const html = renderToStaticMarkup(
      <TimeAgo dateTime="2026-12-12T08:00:00.000Z" className="text-xs" />,
    );

    expect(html).toBe(
      '<time dateTime="2026-12-12T08:00:00.000Z" class="text-xs">12 Dec 2026</time>',
    );
  });

  it("renders nothing for empty or invalid timestamps", () => {
    expect(renderToStaticMarkup(<TimeAgo dateTime="" />)).toBe("");
    expect(renderToStaticMarkup(<TimeAgo dateTime={null} />)).toBe("");
    expect(renderToStaticMarkup(<TimeAgo dateTime="invalid-date" />)).toBe("");
  });
});
