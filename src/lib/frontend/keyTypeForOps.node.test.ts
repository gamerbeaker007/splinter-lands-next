import { keyTypeForOps } from "@/lib/frontend/splBroadcast";
import {
  buildBuyWithDecOp,
  buildClaimWorkOrdersOp,
  buildPlaceWorkOrderOp,
  buildRemoveLiquidityOp,
  buildSetBuildingPropsOp,
  buildSpeedUpWorkOrderOp,
  buildSwapTokensOp,
} from "@/lib/shared/operations/opBuilders";
import { describe, expect, it, vi } from "vitest";

vi.mock("keychain-sdk", () => ({
  KeychainKeyTypes: { posting: "Posting", active: "Active" },
  KeychainSDK: class {},
}));

const u = "beaker007";
// Get resources sends what Make Harvestable builds: all posting ops. Signing
// them with the active key fails with "Missing Posting Authority".
const getResourcesOps = [
  buildSwapTokensOp({
    username: u,
    fromRegionUid: "PR-PNW-1",
    toRegionUid: "PR-PNW-4",
    fromSymbol: "GRAIN",
    toSymbol: "GRAIN",
    inAmount: 10,
    outAmount1: 10,
    outAmount2: 0,
  }),
  buildRemoveLiquidityOp(u, "PR-PNW-4", "GRAIN", 1),
  buildBuyWithDecOp(u, "PR-PNW-4", 5, 1, "WOOD"),
];

describe("keyTypeForOps", () => {
  it("signs Get resources and building settings/claims with posting", () => {
    expect(keyTypeForOps(getResourcesOps)).toBe("Posting");
    expect(keyTypeForOps([buildClaimWorkOrdersOp(u)])).toBe("Posting");
    expect(
      keyTypeForOps([
        buildSetBuildingPropsOp(u, {
          plotIds: [1],
          isRentable: false,
          rentPercent: 0,
          minItemsInWorkOrder: 1,
          maxItemsInWorkOrder: 10,
          maxWorkOrderHours: 1,
        }),
      ])
    ).toBe("Posting");
  });

  it("signs work orders that spend tokens with active", () => {
    const speedUp = buildSpeedUpWorkOrderOp(u, {
      workOrderId: 1,
      timeCrystals: 1,
    });
    const place = buildPlaceWorkOrderOp(u, {
      plotId: 1,
      symbol: "BREAD",
      qty: 1,
      timeCrystals: 0,
      sourceRegionUid: "PR-PNW-4",
      destRegionUid: "PR-PNW-4",
      maxEndDate: new Date(),
    });
    expect(keyTypeForOps([speedUp, place])).toBe("Active");
  });

  it("refuses ops that need both keys", () => {
    expect(() =>
      keyTypeForOps([
        buildClaimWorkOrdersOp(u),
        ...getResourcesOps.slice(0, 1),
        buildSpeedUpWorkOrderOp(u, { workOrderId: 1, timeCrystals: 1 }),
      ])
    ).toThrow(/both the active and the posting key/);
  });
});
