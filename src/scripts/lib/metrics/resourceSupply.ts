import { Prisma } from "@/generated/prisma/client";
import {
  fetchLandResourceSupply,
  fetchLandResourcesPools,
  fetchResourceSupply,
} from "@/lib/backend/api/spl/spl-land-api";
import logger from "@/lib/backend/log/logger.server";
import { prisma } from "@/lib/prisma";
import { SPL_DEV_API } from "@/lib/shared/config/splApiConfig";
import axios from "axios";
import pLimit from "p-limit";

async function fetchLegacySupply() {
  const pools = await fetchLandResourcesPools();
  if (pools.length === 0) {
    throw new Error("Cannot determine resource supply: no land pools returned");
  }
  const resources = [
    ...new Set([...pools.map((pool) => pool.token_symbol), "RESEARCH", "AURA"]),
  ];
  const limit = pLimit(3);
  return Promise.all(
    resources.map((resource) =>
      limit(async () => {
        const rows = await fetchResourceSupply(resource);
        const inRegion = rows.reduce((acc, row) => {
          if (!Number.isFinite(row.amount) || row.amount < 0) {
            throw new Error(`Invalid ${resource} leaderboard amount`);
          }
          return acc.plus(row.amount);
        }, new Prisma.Decimal(0));
        const pool = pools.find((item) => item.token_symbol === resource);
        const inLp = new Prisma.Decimal(pool?.resource_quantity ?? 0);
        if (!inLp.isFinite() || inLp.isNegative()) {
          throw new Error(`Invalid ${resource} pool balance`);
        }
        return {
          resource,
          in_region: inRegion,
          in_lp: inLp,
          total_supply: inRegion.plus(inLp),
        };
      })
    )
  );
}

export async function computeAndStoreTotalSupply(today: Date) {
  logger.info(`⌛ --- Start computeAndStoreTotalSupply...`);

  let results;
  try {
    const rows = await fetchLandResourceSupply();
    results = rows.map((row) => {
      const inRegion = new Prisma.Decimal(row.in_regions);
      const inLp = new Prisma.Decimal(row.in_LPs);
      return {
        resource: row.symbol,
        in_region: inRegion,
        in_lp: inLp,
        total_supply: inRegion.plus(inLp),
      };
    });
  } catch (error) {
    if (
      SPL_DEV_API ||
      !axios.isAxiosError(error) ||
      error.response?.status !== 404
    ) {
      throw error;
    }
    logger.warn(
      "Land supply endpoint is not available on production; using legacy leaderboard and pool data."
    );
    results = await fetchLegacySupply();
  }

  await prisma.$transaction(
    results.map(({ resource, ...supply }) =>
      prisma.resourceSupply.upsert({
        where: {
          date_resource: {
            date: today,
            resource,
          },
        },
        update: supply,
        create: {
          date: today,
          resource,
          ...supply,
        },
      })
    )
  );

  logger.info(
    `✅ Stored resource supply for ${today.toISOString().split("T")[0]}`
  );
}
