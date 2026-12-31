import { createSplReads, regionBalanceFrom } from "@/lib/shared/spl/splReads";
import { effectiveBalance } from "@/lib/shared/landManagerUtils";
import type { SplRegionOverviewData } from "@/types/spl/landManager";
import { describe, expect, it, vi } from "vitest";

describe("production overview responses", () => {
  it("continues accepting the legacy region envelope", async () => {
    const region = { region_uid: "R1", name: "Old region", iron_ready: 5 };
    const get = vi.fn().mockResolvedValue({
      data: {
        dark_energy: { total_dec_staked: 1 },
        regions: { items: [region] },
      },
    });

    const response = await createSplReads(get).fetchProductionOverview(
      "player",
      "token"
    );
    expect(response.regions).toEqual([region]);
  });

  it("rejects failed overview responses", async () => {
    const get = vi.fn().mockResolvedValue({ status: "error", data: null });
    const reads = createSplReads(get);
    await expect(
      reads.fetchRegionOverview("player", "R1", "token")
    ).rejects.toThrow("Failed to load region overview for R1");
    get.mockRejectedValueOnce(new Error("network failed"));
    await expect(
      reads.fetchRegionOverview("player", "R1", "token")
    ).rejects.toThrow("network failed");
  });

  it("normalizes the new resource array without inventing ore balances", async () => {
    const get = vi.fn().mockResolvedValue({
      data: {
        dark_energy: { total_dec_staked: 500 },
        regions: [
          {
            region_uid: "R1",
            region_name: "Region 1",
            region_number: 1,
            resources: [
              {
                symbol: "GRAIN",
                amount_per_hr: 12,
                amount_ready: 20,
                pp: 100,
                worksites: 1,
              },
              {
                symbol: "IRON",
                amount_per_hr: 3,
                amount_ready: 50,
                pp: 100,
                worksites: 1,
              },
            ],
          },
        ],
      },
    });
    const { regions, totalDecStaked } = await createSplReads(
      get
    ).fetchProductionOverview("player", "token");
    expect(totalDecStaked).toBe(500);
    expect(regions[0]).toMatchObject({
      name: "Region 1",
      grain_per_hr: 12,
      grain_ready: 20,
      iron_ready: 50,
    });
    expect(
      effectiveBalance({ GRAIN: 10, IRON: 4, TIN: 8 }, regions[0])
    ).toMatchObject({ GRAIN: 30, IRON: 4, TIN: 8 });
  });

  it("reads actual individual balances from the new region overview", () => {
    const data = {
      grain: { regional_grain: 10 },
      research: { current: 2 },
      resource_balances: [
        { symbol: "IRON", amount: 4 },
        { symbol: "TIN", amount: 5 },
        { symbol: "VANADIUM", amount: 1 },
      ],
    } as SplRegionOverviewData;
    expect(regionBalanceFrom(data)).toMatchObject({
      GRAIN: 10,
      RESEARCH: 2,
      IRON: 4,
      TIN: 5,
      VANADIUM: 1,
    });
  });

  describe("owned resource reads", () => {
    it("omits resource to request all resources", async () => {
      const rows = [
        {
          region_uid: "R1",
          region_number: 1,
          region_name: "Region 1",
          resource_symbol: "GRAIN",
          amount: 10,
        },
      ];
      const get = vi.fn().mockResolvedValue({ data: rows });

      await expect(
        createSplReads(get).fetchOwnedResource("player")
      ).resolves.toEqual(rows);
      expect(get).toHaveBeenCalledWith("vapi", "/land/resources/owned", {
        params: { player: "player" },
      });
    });

    describe("owned deed region reads", () => {
      it("reads each owned region and its plot count", async () => {
        const regions = [{ uid: "PR-PNW-4", count: 12 }];
        const get = vi
          .fn()
          .mockResolvedValue({ status: "success", data: regions });
        const reads = createSplReads(get);

        await expect(reads.fetchOwnedDeedRegions("player")).resolves.toEqual(
          regions
        );
        expect(get).toHaveBeenCalledWith("vapi", "/land/deeds/owned/player");
      });

      it("reads a player without land as no regions", async () => {
        const reads = createSplReads(
          vi.fn().mockResolvedValue({ status: "success", data: null })
        );

        await expect(reads.fetchOwnedDeedRegions("player")).resolves.toEqual(
          []
        );
      });

      it("rejects a failed response, also without data", async () => {
        const reads = createSplReads(
          vi.fn().mockResolvedValue({ status: "error", data: null })
        );

        await expect(reads.fetchOwnedDeedRegions("player")).rejects.toThrow();
      });

      it("rejects malformed owned region summaries", async () => {
        const reads = createSplReads(
          vi.fn().mockResolvedValue({
            status: "success",
            data: [{ uid: "PR-PNW-4", count: "12" }],
          })
        );

        await expect(reads.fetchOwnedDeedRegions("player")).rejects.toThrow();
      });
    });
  });
});
