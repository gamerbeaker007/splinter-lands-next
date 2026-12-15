import logger, { logError } from "@/lib/backend/log/logger.server";
import { prisma } from "@/lib/prisma";
import {
  calcCostsV2,
  determineRecipe,
  parseResourceRecipe,
} from "@/lib/shared/costCalc";
import { PRODUCING_RESOURCES } from "@/lib/shared/statics";

async function computeAndStoreResource(
  date: Date,
  resource: string,
  worksite_type?: string
) {
  const key = worksite_type ? `${resource} ${worksite_type}` : resource;
  // TRIFOIL is minted by Keeps and Castles (token TAX) at rewards_per_hour,
  // as in the player region overview; their grain upkeep isn't hourly.
  const isTrifoil = resource === "TRIFOIL";

  try {
    const deeds = await prisma.deed.findMany({
      where: {
        ...(resource === "ORE" ? { structure_type: "Ore Mine" } : {}),
        worksiteDetail: {
          token_symbol:
            resource === "ORE"
              ? { in: ["IRON", "ORE"] }
              : isTrifoil
                ? "TAX"
                : resource,
          ...(worksite_type ? { worksite_type } : {}),
        },
      },
      include: {
        worksiteDetail: true,
        stakingDetail: true,
      },
    });

    let totalHarvest = 0;
    let totalBasePP = 0;
    let totalRewards = 0;

    for (const deed of deeds) {
      const { stakingDetail, worksiteDetail } = deed;
      if (!stakingDetail || !worksiteDetail) continue;

      totalHarvest += stakingDetail.total_harvest_pp ?? 0;
      totalBasePP += stakingDetail.total_base_pp_after_cap ?? 0;
      totalRewards += worksiteDetail.rewards_per_hour ?? 0;
    }

    const costs = (isTrifoil ? [] : deeds).reduce(
      (acc, deed) => {
        const se = deed.worksiteDetail?.site_efficiency ?? 0;
        const pp = deed.stakingDetail?.total_base_pp_after_cap ?? 0;
        const isConstruction = deed.worksiteDetail?.is_construction ?? false;
        const rationing = deed.stakingDetail?.grain_food_discount ?? 0;
        const liteRationing = deed.stakingDetail?.lite_food_discount ?? 0;
        const grainReqPerHour =
          deed.worksiteDetail?.grain_req_per_hour ?? undefined;
        const deedCosts = calcCostsV2(
          pp,
          se,
          isConstruction,
          rationing,
          liteRationing,
          parseResourceRecipe(deed.worksiteDetail?.resource_recipe) ??
            determineRecipe(resource),
          grainReqPerHour
        );

        // Accumulate costs
        for (const [key, value] of Object.entries(deedCosts)) {
          acc[key] = (acc[key] || 0) + value;
        }

        return acc;
      },
      {} as Record<string, number>
    );

    const data = {
      total_harvest_pp: totalHarvest,
      total_base_pp_after_cap: totalBasePP,
      rewards_per_hour: totalRewards,
      costs_per_hour: costs,
    };

    await prisma.resourceTracking.upsert({
      where: { date_token_symbol: { date, token_symbol: key } },
      create: { date, token_symbol: key, ...data },
      update: data,
    });
  } catch (err) {
    logError(`❌ Failed to compute resource for ${key}`, err);
    throw err;
  }
}

export async function computeAndStoreResourceProduction(today: Date) {
  logger.info(`⌛ --- Start computeAndStoreResourceProduction...`);

  try {
    const activeResources = await prisma.worksiteDetail.findMany({
      distinct: ["token_symbol"],
      select: { token_symbol: true },
    });
    const resources = new Set([
      ...PRODUCING_RESOURCES,
      ...activeResources.map(({ token_symbol }) => token_symbol),
    ]);
    await Promise.all(
      [...resources].map((resource) => computeAndStoreResource(today, resource))
    );

    await computeAndStoreResource(today, "TAX", "CASTLE");
    await computeAndStoreResource(today, "TAX", "KEEP");

    logger.info(
      `✅ Stored resource production for ${today.toISOString().split("T")[0]}`
    );
  } catch (err) {
    logError("❌ Resource production batch failed", err);
    throw err;
  }
}
