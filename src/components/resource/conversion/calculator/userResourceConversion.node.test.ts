import { TRADE_HUB_FEE } from "@/lib/shared/statics";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { useResourceConversion } from "./userResourceConversion";

type Conversion = ReturnType<typeof useResourceConversion>;

function convert(...args: Parameters<typeof useResourceConversion>) {
  let result: Conversion | undefined;
  function Probe() {
    result = useResourceConversion(...args);
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  return result!;
}

describe("resource conversion", () => {
  it("calculates buy and sell at once, excluding deselected amounts", () => {
    const { buy, sell } = convert({ WOOD: 2, IRON: 100 }, ["WOOD"], 0, {
      WOOD: 9,
      IRON: 10,
      SPS: 2,
    });
    // 2 WOOD at 9 DEC each, through the trade hub fee; SPS at 2 DEC.
    expect(buy.dec).toBeCloseTo((2 * 9) / TRADE_HUB_FEE);
    expect(buy.sps).toBeCloseTo((2 * 9) / TRADE_HUB_FEE / 2);
    expect(sell.dec).toBeCloseTo(2 * 9 * TRADE_HUB_FEE);
    expect(sell.sps).toBeCloseTo((2 * 9 * TRADE_HUB_FEE) / 2);
  });

  it("uses the pool price and fee for AURA", () => {
    const { buy, sell } = convert({ AURA: 10 }, ["AURA"], 0, {
      AURA: 2,
      SPS: 2,
    });
    expect(buy.dec).toBeCloseTo(20 / TRADE_HUB_FEE);
    expect(sell.dec).toBeCloseTo(20 * TRADE_HUB_FEE);
    expect(sell.sps).toBeCloseTo(9.5);
  });

  it("adds the preset's fixed DEC cost to buying only", () => {
    const { buy, sell } = convert({ WOOD: 1 }, ["WOOD"], 5, {
      WOOD: 1,
      SPS: 1,
    });
    expect(buy.dec).toBeCloseTo(1 / TRADE_HUB_FEE + 5);
    expect(sell.dec).toBeCloseTo(TRADE_HUB_FEE);
  });

  it("leaves unpriced resources out of the total instead of blocking it", () => {
    const { buy, sell } = convert(
      { WOOD: 2, CINDER: 50, RESEARCH: 3 },
      ["WOOD", "CINDER", "RESEARCH"],
      4,
      { WOOD: 9, RESEARCH: 0, SPS: 2 }
    );
    expect(buy.dec).toBeCloseTo((2 * 9) / TRADE_HUB_FEE + 4);
    expect(sell.dec).toBeCloseTo(2 * 9 * TRADE_HUB_FEE);
  });

  it("does not display a zero total for missing AURA pricing", () => {
    const { buy, sell } = convert({ AURA: 10 }, ["AURA"], 0, { SPS: 2 });
    expect(buy).toEqual({ dec: null, sps: null });
    expect(sell).toEqual({ dec: null, sps: null });
  });
});
