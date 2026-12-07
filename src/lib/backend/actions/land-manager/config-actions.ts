"use server";
import { prisma } from "@/lib/prisma";
import {
  BuyConfig,
  BuyStrategy,
  DEFAULT_BUY_STRATEGY,
  DEFAULT_DONATION_CONFIG,
  DEFAULT_MAKE_HARVESTABLE_STRATEGIES,
  DEFAULT_POST_HARVEST_EXCLUDED_RESOURCES,
  DEFAULT_POST_HARVEST_POOL_PCT,
  DEFAULT_POST_HARVEST_SELL_PCT,
  DEFAULT_POST_HARVEST_STRATEGY,
  DEFAULT_POST_HARVEST_TRANSFER_REGION_UID,
  DEFAULT_RENTAL_STRATEGY,
  DEFAULT_RENTAL_CONFIG,
  DEFAULT_TOP_UP_POOL_STRATEGIES,
  normalizeWorkerBatchSize,
  DonationConfig,
  LandManagerConfig,
  MakeHarvestableStrategy,
  PostHarvestStrategy,
  RentalConfig,
  RentalStrategy,
  TopUpPoolStrategy,
  withDefaultDailyCaps,
} from "@/types/landManager";
import { formatError } from "@/lib/frontend/errorFormat";
import { getAuthStatus } from "../auth-actions";

export async function getLandManagerConfig(): Promise<LandManagerConfig | null> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username) return null;

  const row = await prisma.landManagerConfig.findUnique({
    where: { player: auth.username },
  });

  return {
    player: auth.username,
    enabled_regions: (row?.enabled_regions as number[]) ?? [],
    make_harvestable_strategies:
      (row?.make_harvestable_strategies as MakeHarvestableStrategy[]) ??
      DEFAULT_MAKE_HARVESTABLE_STRATEGIES,
    donation: {
      enabled: row?.donation_enabled ?? DEFAULT_DONATION_CONFIG.enabled,
      pct: row?.donation_pct ?? DEFAULT_DONATION_CONFIG.pct,
      daily_caps: withDefaultDailyCaps(
        row?.donation_daily_caps_json as Record<string, number> | null
      ),
    },
    post_harvest_strategy:
      (row?.post_harvest_strategy as PostHarvestStrategy) ??
      DEFAULT_POST_HARVEST_STRATEGY,
    post_harvest_excluded_resources:
      (row?.post_harvest_excluded_resources as string[]) ??
      DEFAULT_POST_HARVEST_EXCLUDED_RESOURCES,
    post_harvest_sell_pct:
      row?.post_harvest_sell_pct ?? DEFAULT_POST_HARVEST_SELL_PCT,
    post_harvest_pool_pct:
      row?.post_harvest_pool_pct ?? DEFAULT_POST_HARVEST_POOL_PCT,
    post_harvest_transfer_region_uid:
      row?.post_harvest_transfer_region_uid ??
      DEFAULT_POST_HARVEST_TRANSFER_REGION_UID,
    top_up_pool_strategies:
      (row?.top_up_pool_strategies as TopUpPoolStrategy[]) ??
      DEFAULT_TOP_UP_POOL_STRATEGIES,
    rental: {
      strategy:
        (row?.rental_strategy as RentalStrategy) ?? DEFAULT_RENTAL_STRATEGY,
      max_total_dec: row?.rental_max_total_dec ?? 0,
      max_dec_per_day_per_worker: row?.rental_max_dec_per_day_per_worker ?? 0,
      min_land_base_pp: row?.rental_min_land_base_pp ?? 0,
      min_foil: row?.rental_min_foil ?? 0,
      terrain_boost_only: row?.rental_terrain_boost_only ?? false,
      rental_batch_size: row
        ? normalizeWorkerBatchSize(row.rental_batch_size)
        : DEFAULT_RENTAL_CONFIG.rental_batch_size,
      land_renters_only: row?.rental_land_renters_only ?? false,
      include_buildings: row?.rental_include_buildings ?? false,
    },
    buy: {
      strategy: (row?.buy_strategy as BuyStrategy) ?? DEFAULT_BUY_STRATEGY,
      max_total_dec: row?.buy_max_total_dec ?? 0,
      max_dec_per_worker: row?.buy_max_dec_per_worker ?? 0,
      min_land_base_pp: row?.buy_min_land_base_pp ?? 0,
      min_foil: row?.buy_min_foil ?? 0,
      terrain_boost_only: row?.buy_terrain_boost_only ?? false,
      buy_batch_size: normalizeWorkerBatchSize(row?.buy_batch_size ?? 10),
      include_buildings: row?.buy_include_buildings ?? false,
    },
  };
}

export async function saveBuyConfig(
  buy: BuyConfig
): Promise<{ success: boolean; error?: string }> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username) {
    return { success: false, error: "Not authenticated" };
  }

  const batchSize = normalizeWorkerBatchSize(buy.buy_batch_size);

  const data = {
    buy_strategy: buy.strategy,
    buy_max_total_dec: buy.max_total_dec,
    buy_max_dec_per_worker: buy.max_dec_per_worker,
    buy_min_land_base_pp: buy.min_land_base_pp,
    buy_min_foil: buy.min_foil,
    buy_terrain_boost_only: buy.terrain_boost_only,
    buy_batch_size: batchSize,
    buy_include_buildings: buy.include_buildings,
  };

  try {
    await prisma.landManagerConfig.upsert({
      where: { player: auth.username },
      update: data,
      create: { player: auth.username, enabled_regions: [], ...data },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: formatError(error) };
  }
}

export async function saveDonationConfig(
  donation: DonationConfig
): Promise<{ success: boolean; error?: string }> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username) {
    return { success: false, error: "Not authenticated" };
  }

  const pct = Math.max(0, Math.min(100, Math.floor(donation.pct)));
  const cleanedCaps: Record<string, number> = {};
  for (const [symbol, value] of Object.entries(donation.daily_caps ?? {})) {
    if (!symbol) continue;
    const n = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    cleanedCaps[symbol.toUpperCase()] = n;
  }

  try {
    await prisma.landManagerConfig.upsert({
      where: { player: auth.username },
      update: {
        donation_enabled: donation.enabled,
        donation_pct: pct,
        donation_daily_caps_json: cleanedCaps,
      },
      create: {
        player: auth.username,
        enabled_regions: [],
        donation_enabled: donation.enabled,
        donation_pct: pct,
        donation_daily_caps_json: cleanedCaps,
      },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: formatError(error) };
  }
}

export async function saveRentalConfig(
  rental: RentalConfig
): Promise<{ success: boolean; error?: string }> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username) {
    return { success: false, error: "Not authenticated" };
  }

  try {
    await prisma.landManagerConfig.upsert({
      where: { player: auth.username },
      update: {
        rental_strategy: rental.strategy,
        rental_max_total_dec: rental.max_total_dec,
        rental_max_dec_per_day_per_worker: rental.max_dec_per_day_per_worker,
        rental_min_land_base_pp: rental.min_land_base_pp,
        rental_min_foil: rental.min_foil,
        rental_terrain_boost_only: rental.terrain_boost_only,
        rental_batch_size: normalizeWorkerBatchSize(rental.rental_batch_size),
        rental_land_renters_only: rental.land_renters_only,
        rental_include_buildings: rental.include_buildings,
      },
      create: {
        player: auth.username,
        enabled_regions: [],
        rental_strategy: rental.strategy,
        rental_max_total_dec: rental.max_total_dec,
        rental_max_dec_per_day_per_worker: rental.max_dec_per_day_per_worker,
        rental_min_land_base_pp: rental.min_land_base_pp,
        rental_min_foil: rental.min_foil,
        rental_terrain_boost_only: rental.terrain_boost_only,
        rental_batch_size: normalizeWorkerBatchSize(rental.rental_batch_size),
        rental_land_renters_only: rental.land_renters_only,
        rental_include_buildings: rental.include_buildings,
      },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: formatError(error) };
  }
}

export async function saveMakeHarvestableStrategies(
  strategies: MakeHarvestableStrategy[]
): Promise<{ success: boolean; error?: string }> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username) {
    return { success: false, error: "Not authenticated" };
  }

  try {
    await prisma.landManagerConfig.upsert({
      where: { player: auth.username },
      update: { make_harvestable_strategies: strategies },
      create: {
        player: auth.username,
        enabled_regions: [],
        make_harvestable_strategies: strategies,
      },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: formatError(error) };
  }
}
export async function saveTopUpPoolStrategies(
  strategies: TopUpPoolStrategy[]
): Promise<{ success: boolean; error?: string }> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username) {
    return { success: false, error: "Not authenticated" };
  }

  try {
    await prisma.landManagerConfig.upsert({
      where: { player: auth.username },
      update: { top_up_pool_strategies: strategies },
      create: {
        player: auth.username,
        enabled_regions: [],
        top_up_pool_strategies: strategies,
      },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: formatError(error) };
  }
}

export async function savePostHarvestStrategy(
  strategy: PostHarvestStrategy,
  sellPct?: number,
  poolPct?: number,
  transferRegionUid?: string | null
): Promise<{ success: boolean; error?: string }> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username) {
    return { success: false, error: "Not authenticated" };
  }

  let s: number | undefined;
  let p: number | undefined;

  if (
    strategy === "sell_and_pool" &&
    sellPct !== undefined &&
    poolPct !== undefined
  ) {
    s = Math.max(0, Math.min(100, Math.floor(sellPct)));
    p = Math.max(0, Math.min(100, Math.floor(poolPct)));
    if (s + p > 100) {
      return {
        success: false,
        error: "Sell% + Pool% cannot exceed 100",
      };
    }
  }

  // An empty selection is stored as NULL rather than "", so the strategy can
  // tell "no destination chosen yet" from a real region uid.
  const destination =
    transferRegionUid === undefined
      ? undefined
      : transferRegionUid?.trim() || null;

  if (strategy === "transfer_to_region" && destination === null) {
    return {
      success: false,
      error:
        "Select a destination region for the Transfer to a Region strategy",
    };
  }

  const data = {
    post_harvest_strategy: strategy,
    ...(s !== undefined && { post_harvest_sell_pct: s }),
    ...(p !== undefined && { post_harvest_pool_pct: p }),
    ...(destination !== undefined && {
      post_harvest_transfer_region_uid: destination,
    }),
  };

  try {
    await prisma.landManagerConfig.upsert({
      where: { player: auth.username },
      update: data,
      create: {
        player: auth.username,
        enabled_regions: [],
        ...data,
      },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: formatError(error) };
  }
}

export async function savePostHarvestExcludedResources(
  excluded: string[]
): Promise<{ success: boolean; error?: string }> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username) {
    return { success: false, error: "Not authenticated" };
  }

  try {
    await prisma.landManagerConfig.upsert({
      where: { player: auth.username },
      update: { post_harvest_excluded_resources: excluded },
      create: {
        player: auth.username,
        enabled_regions: [],
        post_harvest_excluded_resources: excluded,
      },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: formatError(error) };
  }
}

export async function saveLandManagerConfig(
  enabledRegions: number[]
): Promise<{ success: boolean; error?: string }> {
  const auth = await getAuthStatus();
  if (!auth.authenticated || !auth.username) {
    return { success: false, error: "Not authenticated" };
  }

  try {
    await prisma.landManagerConfig.upsert({
      where: { player: auth.username },
      update: { enabled_regions: enabledRegions },
      create: { player: auth.username, enabled_regions: enabledRegions },
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: formatError(error) };
  }
}
