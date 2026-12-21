import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DecStakeIndicator from "./DECStakeIndicator";

describe("actual DEC stake breakdown", () => {
  it("shows worksite and building amounts alongside the combined total", () => {
    const markup = renderToStaticMarkup(
      createElement(DecStakeIndicator, {
        title: "DEC",
        maxPossibleStakedDec: 1_000_000,
        totalDecStaked: 1_045_000,
        totalBuildingDecStaked: 45_000,
        totalDecNeeded: 515_650,
        totalDecSaved: 5_000,
      })
    );

    expect(markup).toContain("Building stake 45K");
    expect(markup).toContain("Worksite stake 1M");
    expect(markup).toContain(
      "1.045M DEC staked: 1M in worksites and 45K in buildings"
    );
    expect(markup).toContain("DEC staked above theoretical max");
  });

  it("shows zero building stake for older callers without buildings", () => {
    const markup = renderToStaticMarkup(
      createElement(DecStakeIndicator, {
        title: "DEC",
        maxPossibleStakedDec: 50_000,
        totalDecStaked: 20_000,
        totalDecNeeded: 30_000,
        totalDecSaved: 0,
      })
    );

    expect(markup).toContain("Building stake 0");
    expect(markup).toContain("Worksite stake 20K");
  });
});
