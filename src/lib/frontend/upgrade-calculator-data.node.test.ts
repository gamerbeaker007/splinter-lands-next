import { describe, expect, it } from "vitest";
import { netRatesPerHour } from "@/lib/frontend/upgrade-calculator-data";
import type { DeedComplete } from "@/types/deed";
import type { ProductionInfo } from "@/types/productionInfo";

const deed = (productionInfo: Partial<ProductionInfo>) =>
  ({
    productionInfo: { netDEC: 0, produce: [], consume: [], ...productionInfo },
  }) as unknown as DeedComplete;
const row = (resource: string, amount: number) =>
  ({ resource, amount, buyPriceDEC: 0, sellPriceDEC: 0 }) as never;

describe("netRatesPerHour", () => {
  it("nets worksite production against worksite use, without Castles/Keeps", () => {
    const rates = netRatesPerHour([
      deed({
        resource: "GRAIN" as never,
        produce: [row("GRAIN", 300)],
        consume: [row("GRAIN", 100)],
      }),
      deed({
        resource: "WOOD" as never,
        produce: [row("WOOD", 50)],
        consume: [row("GRAIN", 40)],
      }),
      deed({
        resource: "TAX" as never,
        produce: [row("GRAIN", 5), row("WOOD", 7)],
        consume: [row("GRAIN", 1_000)],
      }),
    ]);
    expect(rates).toEqual({ GRAIN: 160, WOOD: 50 });
  });
});
