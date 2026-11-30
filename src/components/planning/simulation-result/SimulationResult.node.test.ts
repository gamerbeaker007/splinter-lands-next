import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SimulationResult } from "./SimulationResult";

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => createElement("span", null, alt),
}));

describe("mixed ore simulation", () => {
  it("shows ore separately and marks the combined DEC value unavailable", () => {
    const markup = renderToStaticMarkup(
      createElement(SimulationResult, {
        items: [
          {
            resource: "ORE",
            produce: [{ resource: "ORE", amount: 50 }],
            consume: [],
            netDEC: null,
          },
          {
            resource: "WOOD",
            produce: [
              { resource: "WOOD", amount: 5, buyPriceDEC: 5, sellPriceDEC: 5 },
            ],
            consume: [],
            netDEC: 5,
          },
        ],
      })
    );
    expect(markup).toContain("ORE");
    expect(markup).toContain("Unavailable (ore mix varies)");
    expect(markup).toContain("50");
  });
});
