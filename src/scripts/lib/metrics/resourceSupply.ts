import { Prisma } from "@/generated/prisma/client";
import { fetchLandResourceSupply } from "@/lib/backend/api/spl/spl-land-api";
import logger from "@/lib/backend/log/logger.server";
import { prisma } from "@/lib/prisma";

export async function computeAndStoreTotalSupply(today: Date) {
  logger.info(`⌛ --- Start computeAndStoreTotalSupply...`);

  // One read for every resource (regions and LPs), TRIFOIL included.
  const rows = await fetchLandResourceSupply();
  const results = rows.map((row) => ({
    resource: row.symbol,
    in_region: new Prisma.Decimal(row.in_regions),
    in_lp: new Prisma.Decimal(row.in_LPs),
  }));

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
