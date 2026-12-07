import { Prisma } from "@/generated/prisma/client";
import { fetchRegionData } from "@/lib/backend/api/spl/spl-land-api";
import logger from "@/lib/backend/log/logger.server";
import { prisma } from "@/lib/prisma";

import DeedUncheckedCreateInput = Prisma.DeedUncheckedCreateInput;
import WorksiteDetailUncheckedCreateInput = Prisma.WorksiteDetailUncheckedCreateInput;
import StakingDetailUncheckedCreateInput = Prisma.StakingDetailUncheckedCreateInput;
import BuildingDetailUncheckedCreateInput = Prisma.BuildingDetailUncheckedCreateInput;

function safeDate(input: Date | string | null | undefined): Date | null {
  if (!input) return null;
  if (typeof input === "string") {
    if (input.startsWith("+")) return null;
    const parsed = new Date(input);
    return isNaN(parsed.getTime()) ? null : parsed;
  }
  return isNaN(input.getTime()) ? null : input;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

// Prisma splits a createMany whose bind parameters exceed Postgres' limit into
// several INSERTs and runs them concurrently. Inside an interactive transaction
// they share one pg client, which pg deprecates ("client.query() when the
// client is already executing a query"). Keeping each chunk under the limit
// means one INSERT per createMany call.
const MAX_BIND_PARAMS = 32_000;

// Rows per chunk so that rows x columns stays under MAX_BIND_PARAMS. Prisma
// inserts the union of the keys present in the batch.
function rowsPerChunk<T>(items: T[], maxRows: number): number {
  const columns = new Set<string>();
  for (const item of items) {
    for (const key of Object.keys(item as object)) columns.add(key);
  }
  return Math.max(
    1,
    Math.min(maxRows, Math.floor(MAX_BIND_PARAMS / Math.max(1, columns.size)))
  );
}

// Generic helper to insert in chunks with logging
async function createManyInChunks<T>(
  label: string,
  allItems: T[],
  createManyFn: (args: {
    data: T[];
    skipDuplicates?: boolean;
  }) => Promise<Prisma.BatchPayload>,
  maxRows = 2000
) {
  if (allItems.length === 0) {
    logger.info(`📦 No ${label} to insert, skipping.`);
    return;
  }

  const chunkSize = rowsPerChunk(allItems, maxRows);
  const chunks = chunk(allItems, chunkSize);
  logger.info(
    `📦 Inserting ${allItems.length} ${label} in ${chunks.length} chunks (size ~${chunkSize})...`
  );

  let totalInserted = 0;

  for (let i = 0; i < chunks.length; i++) {
    const chunkItems = chunks[i];
    const start = Date.now();

    // The old rows are deleted in the same transaction, so a duplicate can
    // only be a row SPL sent twice: skip it rather than fail the refresh.
    const result = await createManyFn({
      data: chunkItems,
      skipDuplicates: true,
    });

    const inserted = result.count ?? 0;
    totalInserted += inserted;

    logger.info(
      `  ▶️ ${label} chunk ${i + 1}/${chunks.length} done in ${
        (Date.now() - start) / 1000
      }s, inserted: ${inserted}`
    );
  }

  logger.info(
    `✅ Finished inserting ${label}. Total inserted: ${totalInserted}`
  );
  const skipped = allItems.length - totalInserted;
  if (skipped > 0) {
    logger.warn(`⚠️ Skipped ${skipped} duplicate ${label} sent by SPL.`);
  }
}

export async function fetchAndProcessRegionData() {
  const start = Date.now();

  const regionNumbers = Array.from({ length: 151 }, (_, i) => i + 1);

  const allDeeds: DeedUncheckedCreateInput[] = [];
  const allWorksites: WorksiteDetailUncheckedCreateInput[] = [];
  const allStakings: StakingDetailUncheckedCreateInput[] = [];
  const allBuildings: BuildingDetailUncheckedCreateInput[] = [];

  const concurrency = 10;
  for (let i = 0; i < regionNumbers.length; i += concurrency) {
    const batch = regionNumbers.slice(i, i + concurrency);

    await Promise.all(
      batch.map(async (region) => {
        const { deeds, building_details, worksite_details, staking_details } =
          await fetchRegionData(region);

        allDeeds.push(
          ...deeds.map((deed) => ({
            ...deed,
            stats: deed.stats ?? Prisma.DbNull,
            land_stats: deed.land_stats ?? Prisma.DbNull,
          }))
        );
        allBuildings.push(
          ...building_details.map((building) => ({
            ...building,
            specializations: building.specializations ?? Prisma.DbNull,
            construction_specialization:
              building.construction_specialization ?? Prisma.DbNull,
          }))
        );

        allWorksites.push(
          ...worksite_details.map((ws) => ({
            ...ws,
            projected_end: safeDate(ws.projected_end),
            segments: ws.segments ?? Prisma.DbNull,
            resource_recipe: ws.resource_recipe ?? Prisma.DbNull,
          }))
        );

        allStakings.push(...staking_details);

        logger.info(`⌛ Region ${region}: ${deeds.length} deeds`);
      })
    );
  }

  if (allDeeds.length === 0) {
    throw new Error("Splinterlands returned no deeds for any region");
  }

  await prisma.$transaction(
    async (tx) => {
      await tx.buildingDetail.deleteMany();
      await tx.stakingDetail.deleteMany();
      await tx.worksiteDetail.deleteMany();
      await tx.deed.deleteMany();

      await createManyInChunks("deeds", allDeeds, (args) =>
        tx.deed.createMany(args)
      );
      await createManyInChunks("buildings", allBuildings, (args) =>
        tx.buildingDetail.createMany(args)
      );
      await createManyInChunks("worksites", allWorksites, (args) =>
        tx.worksiteDetail.createMany(args)
      );
      await createManyInChunks("stakings", allStakings, (args) =>
        tx.stakingDetail.createMany(args)
      );
    },
    { timeout: 600_000 }
  );

  const end = Date.now();

  logger.info(`✅ Stored Deeds, Worksites Details and Staking Details ---`);
  logger.info(`Total time: ${(end - start) / 1000}s`);
}
