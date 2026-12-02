import { describe, expect, it } from "vitest";
import {
  PREVIOUS_TRADE_HUB_FEE_RATE,
  TRADE_HUB_FEE_CHANGE_DATE,
  TRADE_HUB_FEE_RATE,
  tradeHubFeeRateOn,
} from "./statics";

describe("tradeHubFeeRateOn", () => {
  it("uses the old fee before the change date and the new fee from it", () => {
    expect(TRADE_HUB_FEE_CHANGE_DATE).toBe("2026-12-08");
    expect(tradeHubFeeRateOn("2026-12-07")).toBe(PREVIOUS_TRADE_HUB_FEE_RATE);
    expect(tradeHubFeeRateOn("2026-12-08")).toBe(TRADE_HUB_FEE_RATE);
    expect(tradeHubFeeRateOn("2027-01-01")).toBe(TRADE_HUB_FEE_RATE);
  });

  it("compares Dates by their UTC day", () => {
    expect(tradeHubFeeRateOn(new Date("2026-12-07T23:59:59Z"))).toBe(0.1);
    expect(tradeHubFeeRateOn(new Date("2026-12-08T00:00:00Z"))).toBe(0.05);
  });
});
