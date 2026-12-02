import { fetchLandResourcesPools } from "@/lib/backend/api/spl/spl-land-api";
import { getPrices } from "@/lib/backend/api/spl/spl-prices-api";
import logger from "@/lib/backend/log/logger.server";
import { prisma } from "@/lib/prisma";
import { SplLandPool } from "@/types/spl/landPools";
import { TRADE_HUB_BURN_RATE, WORKSITE_MINT_RATES } from "@/lib/shared/statics";

export async function computeAndStoreResourceHubMetrics(today: Date) {
  logger.info(`⌛ --- Start computeAndStoreResourceHubMetrics...`);

  const resources = await fetchLandResourcesPools();
  if (!resources || resources.length === 0) {
    logger.warn("⚠️ No land resource pool data available.");
    return;
  }

  const prices = await getPrices();
  const decUSDPrice = prices?.dec ?? 0;

  const grainResource = resources.find(
    (r: { token_symbol: string }) => r.token_symbol === "GRAIN"
  );
  const grainPrice =
    grainResource && hasLiquidity(grainResource)
      ? grainResource.resource_price
      : 0;

  const dataToInsert = resources.map((row: SplLandPool) => {
    const resourcePrice = row.resource_price;
    const resource = row.token_symbol;
    const { grainEquivalent, factor } = calculateGrainEquivalentAndFactor(
      resource,
      resourcePrice,
      grainPrice,
      hasLiquidity(row)
    );
    return {
      date: today,
      id: row.id,
      token_symbol: row.token_symbol,
      resource_quantity: row.resource_quantity,
      resource_volume: row.resource_volume,
      resource_volume_1: row.resource_volume_1,
      resource_volume_30: row.resource_volume_30,
      resource_price: row.resource_price,
      dec_quantity: row.dec_quantity,
      dec_volume: row.dec_volume,
      dec_volume_1: row.dec_volume_1,
      dec_volume_30: row.dec_volume_30,
      burned_dec: (row.dec_volume_1 ?? 0) * TRADE_HUB_BURN_RATE,
      dec_price: row.dec_price,
      total_shares: row.total_shares,
      created_date: row.created_date,
      last_updated_date: row.last_updated_date,
      dec_usd_value: decUSDPrice,
      grain_equivalent: grainEquivalent,
      factor: factor,
      is_external_resource: row.is_external_resource ?? null,
    };
  });

  await prisma.resourceHubMetrics.createMany({
    data: dataToInsert,
    skipDuplicates: true,
  });

  logger.info(
    `✅ Stored resource hub metrics for ${dataToInsert.length} tokens on ${today.toISOString().split("T")[0]}`
  );
}

function hasLiquidity(pool: SplLandPool): boolean {
  const resource = Number(pool.resource_quantity);
  const dec = Number(pool.dec_quantity);
  return (
    Number.isFinite(resource) && resource > 0 && Number.isFinite(dec) && dec > 0
  );
}

function calculateGrainEquivalentAndFactor(
  tokenSymbol: string,
  resourcePrice: number,
  grainPrice: number,
  hasResourceLiquidity: boolean
): { grainEquivalent: number | null; factor: number | null } {
  if (tokenSymbol === "IRON" || tokenSymbol === "ORE") {
    return { grainEquivalent: null, factor: null };
  }
  if (
    !Number.isFinite(grainPrice) ||
    grainPrice <= 0 ||
    !hasResourceLiquidity ||
    !Number.isFinite(resourcePrice) ||
    resourcePrice <= 0
  ) {
    return { grainEquivalent: null, factor: null };
  }

  if (tokenSymbol === "GRAIN") {
    return { grainEquivalent: 1, factor: 1 };
  }

  const grainEquivalent = resourcePrice / grainPrice;
  const mintRate = WORKSITE_MINT_RATES[tokenSymbol];
  const factor = mintRate
    ? (grainEquivalent * mintRate) / WORKSITE_MINT_RATES.GRAIN
    : null;

  return { grainEquivalent, factor };
}
