import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BuildingLevelInfo from "@/components/buildings/BuildingLevelInfo";

describe("BuildingLevelInfo", () => {
  it.each([
    [1, 10, "20,000"],
    [3, 30, "60,000"],
    [5, 50, "100,000"],
  ])("shows the level %i worker and base PP limits", (level, slots, cap) => {
    const markup = renderToStaticMarkup(
      createElement(BuildingLevelInfo, { level })
    );

    expect(markup).toContain(`${slots} worker slots`);
    expect(markup).toContain(`base PP cap of ${cap}`);
    expect(markup).toContain("foreman&#x27;s limit can reduce");
  });
});
