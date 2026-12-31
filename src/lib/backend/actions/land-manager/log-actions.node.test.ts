import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    landHarvestLog: { findMany: vi.fn() },
    landMythicHarvestLog: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/backend/auth/requirePlayer", () => ({ requirePlayer: vi.fn() }));
vi.mock("@/lib/backend/auth/requireAdmin", () => ({ requireAdmin: vi.fn() }));
vi.mock("../auth-actions", () => ({ getAuthStatus: vi.fn() }));

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/backend/auth/requireAdmin";
import { getDonationsPaidByDay } from "./log-actions";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getDonationsPaidByDay", () => {
  it("reads nothing for anyone but the admin", async () => {
    vi.mocked(requireAdmin).mockRejectedValue(new Error("Unauthorized"));
    await expect(getDonationsPaidByDay()).rejects.toThrow("Unauthorized");
    expect(prisma.landHarvestLog.findMany).not.toHaveBeenCalled();
  });

  it("subtracts the trade hub fee that applied on each donation's date", async () => {
    vi.mocked(prisma.landHarvestLog.findMany).mockResolvedValue([
      // Before the change: 10% fee.
      {
        date: new Date("2026-12-07T10:00:00Z"),
        player: "a",
        donations_json: { GRAIN: 100 },
      },
      // From the change on: 5% fee.
      {
        date: new Date("2026-12-15T10:00:00Z"),
        player: "b",
        donations_json: { GRAIN: 100 },
      },
    ] as never);
    vi.mocked(prisma.landMythicHarvestLog.findMany).mockResolvedValue([]);

    const result = await getDonationsPaidByDay(1, 10);

    expect(result.rows).toEqual([
      { date: "2026-12-15", totals: { GRAIN: 95 }, contributors: ["b"] },
      { date: "2026-12-07", totals: { GRAIN: 90 }, contributors: ["a"] },
    ]);
    expect(result.allTimeTotals).toEqual({ GRAIN: 185 });
  });
});
