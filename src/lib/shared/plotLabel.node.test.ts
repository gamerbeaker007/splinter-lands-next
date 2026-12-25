import { formatPlotLabel } from "@/lib/shared/plotLabel";
import { describe, expect, it } from "vitest";

describe("formatPlotLabel", () => {
  const plot = {
    territory: "Wild Northeast",
    region_uid: "PR-WNE-95",
    region_number: 95,
    tract_number: 7,
    plot_number: 100,
  };

  it("pads region, tract and plot behind the territory letter", () => {
    expect(formatPlotLabel(plot)).toBe("W-095-07-100");
    expect(
      formatPlotLabel({
        ...plot,
        territory: "land of Prosperity",
        region_number: 145,
        tract_number: 10,
        plot_number: 3,
      })
    ).toBe("L-145-10-003");
  });

  it("takes the letter from the region uid without a territory", () => {
    expect(formatPlotLabel({ ...plot, territory: null })).toBe("W-095-07-100");
  });
});
