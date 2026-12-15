import { Prisma } from "@/generated/prisma/client";
import { Resource } from "@/constants/resource/resource";
import { prepareSummary } from "@/lib/backend/helpers/productionCosts";
import { getResourceDECPrices } from "@/lib/backend/helpers/resourcePrices";
import logger from "@/lib/backend/log/logger.server";
import { prisma } from "@/lib/prisma";
import { parseResourceRecipe } from "@/lib/shared/costCalc";
import { ACCOUNTING_RESOURCES } from "@/lib/shared/statics";

type PlayerProductionSummaryInput = Prisma.PlayerProductionSummaryCreateInput;

const UNVALUED_ORE = "ORE";

export async function computeAndStorePlayerProduction(today: Date) {
  logger.info(`⌛ --- Start computeAndStorePlayerProduction...`);

  const deeds = await prisma.deed.findMany({
    include: {
      buildingDetail: true,
      worksiteDetail: true,
      stakingDetail: true,
    },
  });

  // ORE (the mixed ore total) is stored without a DEC value; the estimated
  // individual ores (part of ACCOUNTING_RESOURCES) carry its value.
  const resources = new Set<string>([...ACCOUNTING_RESOURCES, UNVALUED_ORE]);
  for (const deed of deeds) {
    const worksite = deed.worksiteDetail;
    const token = worksite?.token_symbol;
    // TAX plots (Keep/Castle) are accounted as the TRIFOIL they mint.
    if (token && token !== "TAX") resources.add(token);
    for (const item of parseResourceRecipe(worksite?.resource_recipe) ?? []) {
      resources.add(item.symbol);
    }
  }
  const resourceList = [...resources];
  const unitPrices = await getResourceDECPrices();
  const deedsByPlayer = new Map<string, typeof deeds>();
  for (const deed of deeds) {
    if (!deed.player) continue;
    const playerDeeds = deedsByPlayer.get(deed.player) ?? [];
    playerDeeds.push(deed);
    deedsByPlayer.set(deed.player, playerDeeds);
  }

  const playerSummaries: PlayerProductionSummaryInput[] = [];

  for (const [player, flatRows] of deedsByPlayer) {
    const summary = prepareSummary(flatRows, true, true, resourceList);
    const netResources: Record<string, number> = {};
    const decResources: Record<string, number | null> = {};
    const unpricedResources: string[] = [];
    let totalDec = 0;
    for (const resource of resourceList) {
      const amount = summary.reduce(
        (sum, row) =>
          sum + (row.netAdjustedResource[resource as Resource] ?? 0),
        0
      );
      netResources[resource] = amount;
      if (resource === UNVALUED_ORE) {
        decResources[resource] = null;
        continue;
      }
      const price = unitPrices[resource];
      if (amount !== 0 && !Number.isFinite(price)) {
        decResources[resource] = null;
        unpricedResources.push(resource);
      } else {
        const value = amount === 0 ? 0 : amount * price;
        decResources[resource] = value;
        totalDec += value;
      }
    }

    const total_harvest_pp = flatRows.reduce(
      (sum, r) => sum + (r.stakingDetail?.total_harvest_pp ?? 0),
      0
    );
    const total_base_pp_after_cap = flatRows.reduce(
      (sum, r) => sum + (r.stakingDetail?.total_base_pp_after_cap ?? 0),
      0
    );
    const count = flatRows.length;

    playerSummaries.push({
      player,
      total_harvest_pp,
      total_base_pp_after_cap,
      count,
      total_dec: unpricedResources.length ? null : totalDec,
      net_resources: netResources,
      dec_resources: decResources,
      unpriced_resources: unpricedResources,
    });
  }

  logger.info(`🧹 playerProductionSummary - Clearing existing data...`);
  logger.info(`📦 Inserting ${playerSummaries.length} playerSummaries...`);
  await prisma.$transaction([
    prisma.playerProductionSummary.deleteMany(),
    prisma.playerProductionSummary.createMany({ data: playerSummaries }),
  ]);

  logger.info(
    `✅ Stored player production for ${today.toISOString().split("T")[0]}`
  );
}
