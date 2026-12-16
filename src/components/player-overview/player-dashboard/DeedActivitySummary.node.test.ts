import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DeedActivitySummary } from "./DeedActivitySummary";

describe("player deed activity summary", () => {
  it("shows owned deeds and both active counts and percentages", () => {
    const html = renderToStaticMarkup(
      createElement(DeedActivitySummary, {
        summary: { deedsCount: 4, deedsInUse: 1, deedsWithHarvestPP: 3 },
      })
    );

    expect(html).toContain("Owned deeds");
    expect(html).toContain("Active (in use)");
    expect(html).toContain("25.00%");
    expect(html).toContain("1 of 4 deeds");
    expect(html).toContain("Active (harvest PP &gt; 0)");
    expect(html).toContain("75.00%");
    expect(html).toContain("3 of 4 deeds");
  });

  it("shows N/A for activity when there are no owned deeds", () => {
    const html = renderToStaticMarkup(
      createElement(DeedActivitySummary, {
        summary: { deedsCount: 0, deedsInUse: 0, deedsWithHarvestPP: 0 },
      })
    );

    expect(html.match(/N\/A/g)).toHaveLength(2);
    expect(html).not.toContain("NaN");
  });
});
