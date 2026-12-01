import { Deed } from "@/generated/prisma/client";
import { SPL_VAPI } from "@/lib/shared/config/spl-endpoints";
import { DeedComplete } from "@/types/deed";
import { Assets } from "@/types/planner/market/market";
import { ResourceSupplyResponse } from "@/types/resourceSupplyResponse";
import type {
  SplBuildingStatic,
  SplBuildingsStaticResponse,
} from "@/types/spl/buildingsStatic";
import { SplMarketAsset } from "@/types/splMarketAsset";
import { NotFoundError } from "../../error";
import logger from "../../log/logger.server";
import { splLandClient, splServerReads } from "./spl-clients";

/**
 * Server-side vapi.splinterlands.com reads. The per-player reads are the shared
 * implementations (lib/shared/spl/splReads.ts) bound to the server client —
 * re-exported here for the server callers that still need them (worker, region
 * tax views, plot import). Browser code uses lib/frontend/spl-browser-api.ts instead.
 */
export const fetchStakedAssets = splServerReads.fetchStakedAssets;
export const fetchPlayerPoolInfo = splServerReads.fetchPlayerPoolInfo;
export const fetchLandResourcesPools = splServerReads.fetchLandResourcesPools;
export const fetchTaxes = splServerReads.fetchTaxes;

export async function fetchRegionData(region: number) {
  const url = SPL_VAPI.LAND_DEEDS;
  const res = await splLandClient.get(url, {
    params: { region_number: region },
  });

  const data = res.data?.data;
  const emptyRegion = Array.isArray(data?.deeds) && data.deeds.length === 0;
  const isDetailList = (value: unknown) =>
    Array.isArray(value) || (emptyRegion && value === null);

  if (
    res.data?.status !== "success" ||
    !Array.isArray(data?.deeds) ||
    !isDetailList(data?.worksite_details) ||
    !isDetailList(data?.staking_details) ||
    (data.building_details !== undefined &&
      !isDetailList(data.building_details))
  ) {
    throw new Error(`Invalid region ${region} response from Splinterlands API`);
  }

  return {
    deeds: data.deeds.map(
      (deed: Deed & { structure_type?: string | null }) => ({
        ...deed,
        worksite_type: deed.worksite_type ?? deed.structure_type ?? null,
      })
    ),
    building_details: data.building_details ?? [],
    worksite_details: data.worksite_details ?? [],
    staking_details: data.staking_details ?? [],
  };
}

export async function fetchDeedUid(plotId: number) {
  const url = SPL_VAPI.LAND_DEED(plotId);
  const res = await splLandClient.get(url);

  const data = res.data?.data;
  if (!data) throw new NotFoundError(`Plot ${plotId} not found`);

  return data as DeedComplete;
}

export async function fetchResourceSupply(resource: string) {
  const url = SPL_VAPI.LAND_RESOURCE_LEADERBOARDS;
  const params = new URLSearchParams({
    territory: "",
    region: "",
    resource,
    player: "",
    limit: "150000",
  });

  const res = await splLandClient.get(url, { params: params });

  const data = res.data?.data;
  if (res.data?.status !== "success" || !Array.isArray(data)) {
    throw new Error(
      "Invalid resource leaderboard response from Splinterlands API"
    );
  }

  return data as ResourceSupplyResponse[];
}

export interface LandResourceSupply {
  symbol: string;
  in_regions: number;
  in_LPs: number;
}

export async function fetchLandResourceSupply(): Promise<LandResourceSupply[]> {
  const res = await splLandClient.get(SPL_VAPI.LAND_RESOURCE_SUPPLY);
  const data: unknown = res.data?.data;
  if (
    res.data?.status !== "success" ||
    !Array.isArray(data) ||
    data.length === 0
  ) {
    throw new Error(
      "Invalid land resource supply response from Splinterlands API"
    );
  }
  const symbols = new Set<string>();
  for (const row of data) {
    if (
      !row ||
      typeof row !== "object" ||
      typeof row.symbol !== "string" ||
      !row.symbol.trim() ||
      symbols.has(row.symbol) ||
      typeof row.in_regions !== "number" ||
      !Number.isFinite(row.in_regions) ||
      row.in_regions < 0 ||
      typeof row.in_LPs !== "number" ||
      !Number.isFinite(row.in_LPs) ||
      row.in_LPs < 0
    ) {
      throw new Error(
        "Invalid land resource supply row from Splinterlands API"
      );
    }
    symbols.add(row.symbol);
  }
  return data as LandResourceSupply[];
}

export async function fetchAssetsPrices(
  filter?: Assets[]
): Promise<SplMarketAsset[]> {
  try {
    const url = SPL_VAPI.MARKET_LANDING;
    const params =
      filter && filter.length > 0 ? { assets: filter.join(",") } : {};

    const res = await splLandClient.get(url, { params });

    const data = res.data?.data;
    if (!data) throw new Error("Invalid response from Splinterlands API");

    return data.assets as SplMarketAsset[];
  } catch (error) {
    logger.error("❌ Failed to fetch asset prices:", error);
    return [];
  }
}

/** Static building definitions; throws on a bad response so it is never cached. */
export async function fetchBuildingsStatic(): Promise<SplBuildingStatic[]> {
  const res = await splLandClient.get<SplBuildingsStaticResponse>(
    SPL_VAPI.LAND_BUILDINGS_STATIC
  );
  if (res.data?.status !== "success" || !Array.isArray(res.data.data)) {
    throw new Error("Invalid buildings/static response from Splinterlands API");
  }
  return res.data.data;
}

export async function fetchMarketLandData() {
  const url = SPL_VAPI.LAND_DEEDS;
  const params = { status: "market" };

  const res = await splLandClient.get(url, { params });

  const data = res.data?.data;
  if (!data) throw new Error("Invalid response from Splinterlands API");

  return data.deeds as Deed[];
}
