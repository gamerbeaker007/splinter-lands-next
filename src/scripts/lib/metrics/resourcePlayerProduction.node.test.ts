import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  getPrices: vi.fn(),
  deleteMany: vi.fn(),
  createMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    deed: { findMany: mocks.findMany },
    playerProductionSummary: {
      deleteMany: mocks.deleteMany,
      createMany: mocks.createMany,
    },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/backend/helpers/resourcePrices", () => ({
  getResourceDECPrices: mocks.getPrices,
}));
vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { computeAndStorePlayerProduction } from "./resourcePlayerProduction";
import { oreSplitMinCase } from "@/lib/shared/oreSplit";
import { TRADE_HUB_FEE } from "@/lib/shared/statics";

function deed(
  player: string,
  token: string,
  rewards: number,
  options?: {
    structure?: string;
    recipe?: { symbol: string; qty: number }[];
    region?: string;
  }
) {
  return {
    player,
    region_uid: options?.region ?? "region",
    structure_type: options?.structure ?? null,
    worksiteDetail: {
      token_symbol: token,
      rewards_per_hour: rewards,
      resource_recipe: options?.recipe ?? [],
      grain_req_per_hour: 0,
      site_efficiency: 1,
      is_construction: false,
    },
    stakingDetail: { total_base_pp_after_cap: 10, total_harvest_pp: 20 },
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.transaction.mockResolvedValue([]);
});

it("stores new resource production and recipe costs and values them when priced", async () => {
  mocks.findMany.mockResolvedValue([
    deed("player", "SEED", 10, { region: "one" }),
    deed("player", "WOOD", 2, {
      region: "two",
      recipe: [{ symbol: "SEED", qty: 0.1 }],
    }),
  ]);
  mocks.getPrices.mockResolvedValue({ SEED: 2, WOOD: 3 });

  await computeAndStorePlayerProduction(new Date("2026-11-30"));

  const [row] = mocks.createMany.mock.calls[0][0].data;
  // 9 SEED after tax, minus a 1 SEED deficit grossed up for the trade hub fee.
  const netSeed = 9 - 1 / TRADE_HUB_FEE; // ≈ 7.947 at the 5% fee
  expect(row.net_resources.SEED).toBeCloseTo(netSeed);
  expect(row.dec_resources.SEED).toBeCloseTo(netSeed * 2);
  expect(row.dec_resources.WOOD).toBeCloseTo(5.4);
  expect(row).not.toHaveProperty("dec_wood");
  expect(row.total_dec).toBeCloseTo(netSeed * 2 + 5.4);
  expect(row.unpriced_resources).toEqual([]);
  expect(mocks.transaction).toHaveBeenCalledOnce();
});

it("saves unpriced new resources and mixed ore without affecting other players", async () => {
  mocks.findMany.mockResolvedValue([
    deed("unpriced", "AURA", 1),
    deed("unpriced", "ESSENCE", 2),
    deed("miner", "IRON", 5, { structure: "Ore Mine" }),
    deed("priced", "WOOD", 4),
  ]);
  mocks.getPrices.mockResolvedValue({ WOOD: 2 });

  await computeAndStorePlayerProduction(new Date("2026-11-30"));

  const rows = mocks.createMany.mock.calls[0][0].data;
  const unpriced = rows.find(
    (row: { player: string }) => row.player === "unpriced"
  );
  expect(unpriced.net_resources.ESSENCE).toBeCloseTo(1.8);
  expect(unpriced.dec_resources.ESSENCE).toBeNull();
  expect(unpriced.dec_resources.AURA).toBeNull();
  expect(unpriced.total_dec).toBeNull();
  expect(unpriced.unpriced_resources).toEqual(
    expect.arrayContaining(["AURA", "ESSENCE"])
  );
  const miner = rows.find((row: { player: string }) => row.player === "miner");
  expect(miner.net_resources.ORE).toBeCloseTo(4.5);
  expect(miner.dec_resources.ORE).toBeNull();
  expect(miner.unpriced_resources).not.toContain("ORE");
  // The estimated ores are unpriced here, so the total is unavailable.
  expect(miner.unpriced_resources).toEqual(
    expect.arrayContaining(["IRON", "TIN"])
  );
  expect(miner.total_dec).toBeNull();
  const priced = rows.find(
    (row: { player: string }) => row.player === "priced"
  );
  expect(priced.total_dec).toBeCloseTo(7.2);
  expect(priced.unpriced_resources).toEqual([]);
});

it("values an ore mine by its estimated ores, keeping ORE unvalued", async () => {
  mocks.findMany.mockResolvedValue([
    deed("miner", "IRON", 100, { structure: "Ore Mine" }),
  ]);
  const prices = { IRON: 1, TIN: 2, COPPER: 3, RHODIUM: 4, VANADIUM: 5 };
  mocks.getPrices.mockResolvedValue({ ...prices, GRAIN: 0.1 });

  await computeAndStorePlayerProduction(new Date("2026-11-30"));

  const [row] = mocks.createMany.mock.calls[0][0].data;
  expect(row.net_resources.ORE).toBeCloseTo(90);
  expect(row.dec_resources.ORE).toBeNull();
  expect(row.unpriced_resources).toEqual([]);
  let oreDec = 0;
  for (const [ore, share] of Object.entries(oreSplitMinCase(10))) {
    const amount = 90 * share;
    expect(row.net_resources[ore]).toBeCloseTo(amount);
    expect(row.dec_resources[ore]).toBeCloseTo(
      amount * prices[ore as keyof typeof prices]
    );
    oreDec += amount * prices[ore as keyof typeof prices];
  }
  expect(row.total_dec).toBeCloseTo(oreDec + (row.dec_resources.GRAIN ?? 0));
});

it("stores the untaxed TRIFOIL a Keep/Castle mints", async () => {
  mocks.findMany.mockResolvedValue([deed("lord", "TAX", 14)]);
  mocks.getPrices.mockResolvedValue({ TRIFOIL: 2 });

  await computeAndStorePlayerProduction(new Date("2026-11-30"));

  const [row] = mocks.createMany.mock.calls[0][0].data;
  expect(row.net_resources.TRIFOIL).toBeCloseTo(14);
  expect(row.dec_resources.TRIFOIL).toBeCloseTo(28);
  expect(row.net_resources.TAX).toBeUndefined();
  expect(row.total_dec).toBeCloseTo(28);
});

it("includes every newly observed worksite resource", async () => {
  const resources = [
    "SEED",
    "ESSENCE",
    "STORM",
    "SOUL",
    "SPARKSTONE",
    "VIRTULIUM",
    "HELIO",
  ];
  mocks.findMany.mockResolvedValue(
    resources.map((resource) => deed("player", resource, 1))
  );
  mocks.getPrices.mockResolvedValue({});

  await computeAndStorePlayerProduction(new Date("2026-11-30"));

  const [row] = mocks.createMany.mock.calls[0][0].data;
  for (const resource of resources) {
    expect(row.net_resources[resource]).toBeCloseTo(0.9);
    expect(row.dec_resources[resource]).toBeNull();
    expect(row.unpriced_resources).toContain(resource);
  }
});

it("does not replace existing summaries if price loading fails", async () => {
  mocks.findMany.mockResolvedValue([deed("player", "SEED", 1)]);
  mocks.getPrices.mockRejectedValue(new Error("pool unavailable"));

  await expect(computeAndStorePlayerProduction(new Date())).rejects.toThrow(
    "pool unavailable"
  );
  expect(mocks.deleteMany).not.toHaveBeenCalled();
  expect(mocks.transaction).not.toHaveBeenCalled();
});
