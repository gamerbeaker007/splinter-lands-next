"use client";

import {
  getBuildingsPageData,
  getOwnedResources,
  type BuildingsPageData,
} from "@/lib/frontend/land-buildings-data";
import {
  getLandPools,
  getPlayerPoolPositions,
  getWalletTokenBalances,
} from "@/lib/frontend/land-data";
import { getProductionPageData } from "@/lib/frontend/land-production-data";
import { getSplSession } from "@/lib/frontend/splSession";
import { computePoolHolding } from "@/lib/shared/poolPositionUtils";
import type { DeedComplete } from "@/types/deed";

/**
 * Everything the Upgrade Calculator reads, from the Land Manager's existing
 * loaders (and their memos): the player's buildings with their plot reads
 * (Buildings page), every deed's production per hour (Production page), the
 * region resources they hold, the wallet items construction takes (DEC,
 * blueprints), and the unlocked part of their liquidity pool positions. Each part fails on its own so the page can say which numbers
 * are missing. Amounts are keyed by SPL symbol.
 */
export interface UpgradeCalculatorData {
  player: string | null;
  buildings: BuildingsPageData | null;
  buildingsError: string | null;
  /** Net per hour (produced − consumed by the worksites), by symbol. */
  ratesPerHour: Record<string, number> | null;
  ratesError: string | null;
  /** Region resources summed over all regions, plus wallet balances. */
  inventory: Record<string, number> | null;
  inventoryError: string | null;
  /**
   * Withdrawable from the player's liquidity pools without the 10% penalty
   * (out of the 30-day lock): the resource and the DEC of each position.
   */
  poolInventory: Record<string, number> | null;
  poolError: string | null;
  readAt: number;
}

const message = (reason: unknown, fallback: string) =>
  reason instanceof Error ? reason.message : fallback;

/**
 * Net production per hour of the worksites: what they produce after tax,
 * less what they use, as the region overview counts it. Castles and Keeps are
 * left out: their captured tax and grain fee come per tax collection, not per
 * hour (a bonus on top of this).
 */
export function netRatesPerHour(deeds: DeedComplete[]): Record<string, number> {
  const rates: Record<string, number> = {};
  for (const deed of deeds) {
    const info = deed.productionInfo;
    if (!info || info.resource === "TAX") continue;
    for (const row of info.produce) {
      rates[row.resource] = (rates[row.resource] ?? 0) + row.amount;
    }
    for (const row of info.consume) {
      rates[row.resource] = (rates[row.resource] ?? 0) - row.amount;
    }
  }
  return rates;
}

export async function getUpgradeCalculatorData(
  walletSymbols: string[],
  fresh = false
): Promise<UpgradeCalculatorData> {
  const player = getSplSession()?.username?.toLowerCase() ?? null;
  if (!player) {
    return {
      player: null,
      buildings: null,
      buildingsError: "Not authenticated",
      ratesPerHour: null,
      ratesError: "Not authenticated",
      inventory: null,
      inventoryError: "Not authenticated",
      poolInventory: null,
      poolError: "Not authenticated",
      readAt: Date.now(),
    };
  }
  const [buildings, production, owned, wallet, pools] =
    await Promise.allSettled([
      getBuildingsPageData(fresh),
      getProductionPageData(fresh),
      getOwnedResources(undefined, fresh),
      getWalletTokenBalances(player, walletSymbols),
      getUnlockedPoolAmounts(player, fresh),
    ]);

  let inventory: Record<string, number> | null = null;
  let inventoryError: string | null = null;
  if (owned.status === "fulfilled" && wallet.status === "fulfilled") {
    inventory = { ...wallet.value };
    for (const balances of Object.values(owned.value.balances)) {
      for (const [symbol, amount] of Object.entries(balances)) {
        inventory[symbol] = (inventory[symbol] ?? 0) + amount;
      }
    }
  } else {
    const failed = owned.status === "rejected" ? owned : wallet;
    inventoryError = message(
      (failed as PromiseRejectedResult).reason,
      "Could not read your resources"
    );
  }

  const productionError =
    production.status === "rejected"
      ? message(production.reason, "Could not read your deeds")
      : (production.value.error ?? null);

  return {
    player,
    buildings: buildings.status === "fulfilled" ? buildings.value : null,
    buildingsError:
      buildings.status === "rejected"
        ? message(buildings.reason, "Could not read your buildings")
        : (buildings.value.error ?? null),
    ratesPerHour:
      production.status === "fulfilled" && !production.value.error
        ? netRatesPerHour(production.value.deeds)
        : null,
    ratesError: productionError,
    inventory,
    inventoryError,
    poolInventory: pools.status === "fulfilled" ? pools.value : null,
    poolError:
      pools.status === "rejected"
        ? message(pools.reason, "Could not read your pool positions")
        : null,
    readAt: Date.now(),
  };
}

/** Resource and DEC withdrawable from every pool position without the penalty. */
async function getUnlockedPoolAmounts(
  player: string,
  fresh: boolean
): Promise<Record<string, number>> {
  const [positions, { pools, error }] = await Promise.all([
    getPlayerPoolPositions(player, [], fresh),
    getLandPools(),
  ]);
  if (error) throw new Error(error);
  const amounts: Record<string, number> = {};
  for (const position of Object.values(positions)) {
    const holding = computePoolHolding(position, pools);
    if (holding.unlockedResource > 0) {
      amounts[position.symbol] =
        (amounts[position.symbol] ?? 0) + holding.unlockedResource;
    }
    if (holding.unlockedDec > 0) {
      amounts.DEC = (amounts.DEC ?? 0) + holding.unlockedDec;
    }
  }
  return amounts;
}
