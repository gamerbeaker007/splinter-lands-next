import {
  checkBuildingBasePp,
  foremanBasePpCap,
  isForeman,
  type ForemanCandidate,
} from "@/lib/shared/buildings/foreman";
import { determineLandBoosts } from "@/lib/utils/cardUtil";
import type { SplCardDetails } from "@/types/splCardDetails";
import { describe, expect, it } from "vitest";

const NO_BOOST = {
  produceBoost: { GRAIN: 0, WOOD: 0, STONE: 0, IRON: 0, AURA: 0 },
  consumeGrainDiscount: 0,
  liteConsumeGrainDiscount: 0,
  bloodlineBoost: 0,
  decDiscount: 0,
  replacePowerCore: false,
  laborLuck: false,
} as unknown as ForemanCandidate["landBoosts"];

const card = (over: Partial<ForemanCandidate>): ForemanCandidate => ({
  name: "card",
  edition: 7,
  foil: 0,
  bcx: 1,
  maxBcx: 1,
  landBasePP: 0,
  landBoosts: NO_BOOST,
  ...over,
});

// Whitepaper "Foremen" examples.
const vov = (bcx: number) =>
  card({ name: "VoV", edition: 21, bcx, maxBcx: 400, landBasePP: 0 });
const miner = (bcx: number, foil = 0) =>
  card({
    name: "Undying Miner",
    edition: 19,
    foil,
    bcx,
    maxBcx: 11,
    landBoosts: { ...NO_BOOST!, laborLuck: true },
  });

describe("foreman base PP cap", () => {
  it("scales with CC over the max CC of the foil", () => {
    expect(foremanBasePpCap(vov(80))).toBe(20_000);
    expect(foremanBasePpCap(vov(200))).toBe(50_000);
    expect(foremanBasePpCap(miner(7))).toBeCloseTo(63_636.364, 2);
  });

  it("gives black foil the full cap and a normal card none", () => {
    expect(foremanBasePpCap(miner(1, 3))).toBe(100_000);
    expect(foremanBasePpCap(card({}))).toBe(0);
  });

  it("uses the lower of the level and the best foreman's cap", () => {
    // Example 1: 200 CC VoV on a level 4 building → 50k.
    expect(checkBuildingBasePp([vov(200)], 80_000).cap).toBe(50_000);
    // Example 2: 7 CC Undying Miner on a level 2 building → 40k.
    const check = checkBuildingBasePp(
      [miner(7), vov(80), card({ landBasePP: 45_000 })],
      40_000
    );
    expect(check.foreman?.name).toBe("Undying Miner");
    expect(check.cap).toBe(40_000);
    expect(check.wasted).toBe(5_000);
    expect(check.wastedByCard).toEqual([0, 0, 5_000]);
  });

  it("reports the raw PP excess and the workers whose PP is unused", () => {
    const check = checkBuildingBasePp(
      [
        { ...vov(200), landBasePP: 19_903.425 },
        card({ landBasePP: 5_000 }),
        card({ landBasePP: 5_000 }),
      ],
      20_000
    );

    expect(check.basePp).toBeCloseTo(29_903.425);
    expect(check.wasted).toBeCloseTo(9_903.425);
    expect(check.wastedByCard[0]).toBe(0);
    expect(check.wastedByCard[1]).toBeCloseTo(4_903.425);
    expect(check.wastedByCard[2]).toBe(5_000);
  });

  it("has no cap without a foreman", () => {
    expect(
      checkBuildingBasePp([card({ landBasePP: 5_000 })], 20_000)
    ).toMatchObject({ foremanCap: 0, cap: 0, wasted: 5_000 });
  });
});

describe("foremen outside the land set", () => {
  it("treats ElectroFox (edition 17) as a foreman from its card-detail abilities", () => {
    const electroFox = {
      id: 980,
      name: "ElectroFox",
      stats: {
        land_abilities: [
          [["STATIC_CHARGE", 0.05], ["ENERGIZED"]],
          [["STATIC_CHARGE", 0.15], ["ENERGIZED"]],
          [["STATIC_CHARGE", 0.3], ["ENERGIZED"]],
          [["STATIC_CHARGE", 0.6], ["ENERGIZED"]],
        ],
      },
    } as unknown as SplCardDetails;
    const landBoosts = determineLandBoosts(
      "legendary",
      "regular",
      1,
      electroFox
    );
    expect(landBoosts.replacePowerCore).toBe(true);
    expect(isForeman({ edition: 17, landBoosts })).toBe(true);
  });
});
