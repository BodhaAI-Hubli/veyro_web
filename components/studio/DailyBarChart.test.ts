import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import DailyBarChart from "./DailyBarChart";

describe("DailyBarChart", () => {
  it("renders accessible inline SVG bars and data table with zero client JS", () => {
    const html = renderToStaticMarkup(
      createElement(DailyBarChart, {
        title: "Views (last 7 days)",
        total: 15,
        unitLabel: "views",
        data: [
          { day: "2026-12-23", value: 0 },
          { day: "2026-12-24", value: 10 },
          { day: "2026-12-25", value: 5 },
        ],
      }),
    );

    expect(html).toContain("Views (last 7 days)");
    expect(html).toContain("role=\"img\"");
    expect(html).toContain("2026-12-24: 10 views");
    expect(html).toContain("Show daily table");
  });

  it("shows empty notice instead of fake bars when data is empty", () => {
    const html = renderToStaticMarkup(
      createElement(DailyBarChart, {
        title: "Likes",
        total: 0,
        unitLabel: "likes",
        data: [],
      }),
    );

    expect(html).toContain("No data for this range yet.");
    expect(html).not.toContain("<svg");
  });
});
