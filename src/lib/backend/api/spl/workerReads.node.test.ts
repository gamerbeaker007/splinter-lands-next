import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/backend/api/spl/spl-clients", () => ({
  splLandClient: { get: vi.fn() },
  splBaseClient: { get: vi.fn() },
  splServerReads: {},
}));

vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
  splBaseClient,
  splLandClient,
} from "@/lib/backend/api/spl/spl-clients";
import logger from "@/lib/backend/log/logger.server";
import { fetchCardDetails } from "@/lib/backend/api/spl/spl-base-api";
import {
  fetchRegionData,
  fetchMarketLandData,
  fetchLandResourceSupply,
} from "@/lib/backend/api/spl/spl-land-api";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("worker SPL reads", () => {
  it("accepts the new region shape without inventing a worksite label", async () => {
    vi.mocked(splLandClient.get).mockResolvedValue({
      data: {
        status: "success",
        data: {
          deeds: [
            {
              deed_uid: "deed",
              player: "player",
              structure_type: "Runology Tower",
            },
          ],
          building_details: [{ deed_uid: "deed", building_type: "tower" }],
          worksite_details: [],
          staking_details: [],
        },
      },
    });

    const data = await fetchRegionData(1);
    expect(data.deeds[0]).toMatchObject({
      structure_type: "Runology Tower",
    });
    expect(data.building_details).toHaveLength(1);
  });

  it("rejects a nonempty region response without building details", async () => {
    vi.mocked(splLandClient.get).mockResolvedValue({
      data: {
        status: "success",
        data: {
          deeds: [{ deed_uid: "deed", player: "player" }],
          worksite_details: [],
          staking_details: [],
        },
      },
    });

    await expect(fetchRegionData(1)).rejects.toThrow("Invalid region 1");
  });

  it("accepts null detail lists for an empty region", async () => {
    vi.mocked(splLandClient.get).mockResolvedValue({
      data: {
        status: "success",
        data: {
          deeds: [],
          building_details: null,
          worksite_details: null,
          staking_details: null,
        },
      },
    });

    await expect(fetchRegionData(14)).resolves.toEqual({
      deeds: [],
      building_details: [],
      worksite_details: [],
      staking_details: [],
    });
  });

  it("rejects incomplete or unsuccessful region responses", async () => {
    vi.mocked(splLandClient.get).mockResolvedValue({
      data: { status: "success", data: { deeds: [] } },
    });
    await expect(fetchRegionData(1)).rejects.toThrow("Invalid region 1");

    for (const field of [
      "building_details",
      "worksite_details",
      "staking_details",
    ]) {
      vi.mocked(splLandClient.get).mockResolvedValue({
        data: {
          status: "success",
          data: {
            deeds: [{ deed_uid: "deed", player: "player" }],
            building_details: [],
            worksite_details: [],
            staking_details: [],
            [field]: null,
          },
        },
      });
      await expect(fetchRegionData(1)).rejects.toThrow("Invalid region 1");
    }

    vi.mocked(splLandClient.get).mockResolvedValue({
      data: {
        status: "error",
        data: { deeds: [], worksite_details: [], staking_details: [] },
      },
    });
    await expect(fetchRegionData(1)).rejects.toThrow("Invalid region 1");
  });

  it("validates the market deed-list envelope", async () => {
    vi.mocked(splLandClient.get).mockResolvedValue({
      data: {
        status: "success",
        data: {
          deeds: [{ deed_uid: "deed", player: "player" }],
          building_details: [],
          worksite_details: [],
          staking_details: [],
        },
      },
    });
    expect(await fetchMarketLandData()).toEqual([
      { deed_uid: "deed", player: "player" },
    ]);
    vi.mocked(splLandClient.get).mockResolvedValue({
      data: { status: "error", data: { deeds: [] } },
    });
    await expect(fetchMarketLandData()).rejects.toThrow("Invalid response");
  });

  it("rejects malformed card responses", async () => {
    vi.mocked(splBaseClient.get).mockResolvedValue({ data: { error: "bad" } });
    await expect(fetchCardDetails()).rejects.toThrow("Invalid card details");
  });

  it("validates the aggregate supply envelope and rows", async () => {
    vi.mocked(splLandClient.get).mockResolvedValue({
      data: {
        status: "success",
        data: [{ symbol: "GRAIN", in_regions: 1.2, in_LPs: 0.3 }],
      },
    });
    await expect(fetchLandResourceSupply()).resolves.toEqual([
      { symbol: "GRAIN", in_regions: 1.2, in_LPs: 0.3 },
    ]);

    for (const data of [
      [],
      [{ symbol: "GRAIN", in_regions: "1", in_LPs: 0 }],
      [{ symbol: "GRAIN", in_regions: 1, in_LPs: Infinity }],
      [
        { symbol: "GRAIN", in_regions: 1, in_LPs: 0 },
        { symbol: "GRAIN", in_regions: 2, in_LPs: 0 },
      ],
    ]) {
      vi.mocked(splLandClient.get).mockResolvedValue({
        data: { status: "success", data },
      });
      await expect(fetchLandResourceSupply()).rejects.toThrow(
        "Invalid land resource supply"
      );
    }
  });

  it("clamps negative regional and LP supply to zero and logs the original values", async () => {
    vi.mocked(splLandClient.get).mockResolvedValue({
      data: {
        status: "success",
        data: [
          { symbol: "RESEARCH", in_regions: 393820476.67, in_LPs: -1650000 },
          { symbol: "GRAIN", in_regions: -1.5, in_LPs: 0.3 },
          { symbol: "WOOD", in_regions: 0, in_LPs: 1 },
        ],
      },
    });

    await expect(fetchLandResourceSupply()).resolves.toEqual([
      { symbol: "RESEARCH", in_regions: 393820476.67, in_LPs: 0 },
      { symbol: "GRAIN", in_regions: 0, in_LPs: 0.3 },
      { symbol: "WOOD", in_regions: 0, in_LPs: 1 },
    ]);
    expect(logger.warn).toHaveBeenCalledTimes(2);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining("RESEARCH"),
      { in_regions: 393820476.67, in_LPs: -1650000 }
    );
  });
});
