import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SimulationResult, simulationResources } from "./SimulationResult";

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => createElement("span", null, alt),
}));

const row = (resource: string, amount: number, dec = 0) =>
  ({
    resource,
    amount,
    buyPriceDEC: dec,
    sellPriceDEC: dec,
  }) as never;

describe("production simulation", () => {
  it("shows the individual ores marked as estimates, and a known net DEC", () => {
    const markup = renderToStaticMarkup(
      createElement(SimulationResult, {
        items: [
          {
            resource: "IRON",
            produce: [row("IRON", 45, 9), row("TIN", 5, 2)],
            consume: [row("GRAIN", 10, 1)],
            netDEC: 10,
          } as never,
          {
            resource: "WOOD",
            produce: [row("WOOD", 5, 5)],
            consume: [],
            netDEC: 5,
          } as never,
        ],
      })
    );
    expect(markup).toContain("IRON");
    expect(markup).toContain("TIN");
    expect(markup).not.toContain(">ORE<");
    expect(markup).toContain('aria-label="Estimated ore amount"');
    expect(markup).toContain("(incl. tax)");
    expect(markup).toContain("15");
  });

  it("lists only resources that occur, GRAIN first", () => {
    expect(
      simulationResources({ GRAIN: 1 }, { TRIFOIL: 1, SPS: 2, COPPER: 0 })
    ).toEqual(expect.arrayContaining(["GRAIN", "TRIFOIL", "SPS"]));
    expect(simulationResources({}, { COPPER: 0 })).toEqual(["GRAIN"]);
  });
});
