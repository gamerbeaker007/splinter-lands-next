import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  deeds: vi.fn(),
  worksites: vi.fn(),
  upsert: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    deed: { findMany: mocks.deeds },
    worksiteDetail: { findMany: mocks.worksites },
    resourceTracking: { upsert: mocks.upsert },
  },
}));
vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { info: vi.fn() },
  logError: vi.fn(),
}));

import { computeAndStoreResourceProduction } from "./resourceProduction";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.worksites.mockResolvedValue([]);
  mocks.deeds.mockResolvedValue([]);
  mocks.upsert.mockResolvedValue({});
});

it("queries ore mines reporting IRON or ORE as mixed ORE production", async () => {
  await computeAndStoreResourceProduction(new Date("2026-11-30"));
  expect(mocks.deeds).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        structure_type: "Ore Mine",
        worksiteDetail: { token_symbol: { in: ["IRON", "ORE"] } },
      },
    })
  );
  expect(mocks.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      create: expect.objectContaining({ token_symbol: "ORE" }),
    })
  );
});
