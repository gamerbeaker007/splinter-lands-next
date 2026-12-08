-- AlterTable
ALTER TABLE "resource_tracking" ADD COLUMN     "costs_per_hour" JSONB;

-- Historical total_supply values contain regional balances only. The new
-- breakdown is nullable so those snapshots retain their original meaning.
ALTER TABLE "resource_supply"
  ALTER COLUMN "total_supply" TYPE DECIMAL(65,30),
  ADD COLUMN "in_region" DECIMAL(65,30),
  ADD COLUMN "in_lp" DECIMAL(65,30);

-- AlterTable
-- The per-resource DEC columns are replaced by the dec_resources JSON. The
-- worker rebuilds the table every night, so nothing needs to be migrated.
ALTER TABLE "player_production_summary"
  ALTER COLUMN "total_dec" DROP NOT NULL,
  DROP COLUMN "dec_grain",
  DROP COLUMN "dec_wood",
  DROP COLUMN "dec_stone",
  DROP COLUMN "dec_iron",
  DROP COLUMN "dec_research",
  DROP COLUMN "dec_aura",
  DROP COLUMN "dec_sps",
  ADD COLUMN "net_resources" JSONB,
  ADD COLUMN "dec_resources" JSONB,
  ADD COLUMN "unpriced_resources" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "resource_hub_metrics" ADD COLUMN     "is_external_resource" BOOLEAN,
ADD COLUMN     "burned_dec" DOUBLE PRECISION,
ALTER COLUMN "grain_equivalent" DROP NOT NULL,
ALTER COLUMN "factor" DROP NOT NULL;

-- Backfill burned_dec. Half of the trade hub fee is burnt: the fee was 10%
-- (5% burnt) and is 5% (2.5% burnt) from the cutoff date on. Rows written by
-- the old worker after the cutoff get the new rate too. From now on the worker
-- stores burned_dec itself (TRADE_HUB_BURN_RATE). Adjust the cutoff date
-- (YYYY-MM-DD) here if SPL moves the change, together with
-- TRADE_HUB_FEE_CHANGE_DATE in src/lib/shared/statics.ts.
UPDATE "resource_hub_metrics"
SET "burned_dec" = COALESCE("dec_volume_1", 0) *
  CASE WHEN "date" < DATE '2026-12-15' THEN 0.05 ELSE 0.025 END;

-- AlterTable
-- The worker rewrites every deed on its next run (details cascade), so rows
-- without a player can go before the column becomes required.
DELETE FROM "deed" WHERE "player" IS NULL;
ALTER TABLE "deed"
  ADD COLUMN "building_type" TEXT,
  ADD COLUMN "project_type" TEXT,
  ADD COLUMN "structure_type" TEXT,
  DROP COLUMN "worksite_type",
  ALTER COLUMN "player" SET NOT NULL;

-- AlterTable
ALTER TABLE "staking_detail" ADD COLUMN     "building_dec_staked" DOUBLE PRECISION,
ADD COLUMN     "foreman_base_pp_cap" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "building_detail" (
    "deed_uid" TEXT NOT NULL,
    "id" INTEGER NOT NULL,
    "building_type" TEXT,
    "project_type" TEXT,
    "is_construction" BOOLEAN,
    "building_dec_staked" DOUBLE PRECISION,
    "is_building_active" BOOLEAN,
    "building_level" INTEGER,
    "specializations" JSONB,
    "construction_specialization" JSONB,
    "has_work_orders" BOOLEAN,

    CONSTRAINT "building_detail_pkey" PRIMARY KEY ("deed_uid")
);

-- AddForeignKey
ALTER TABLE "building_detail" ADD CONSTRAINT "building_detail_deed_uid_fkey" FOREIGN KEY ("deed_uid") REFERENCES "deed"("deed_uid") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "land_work_order_history_seen" (
    "player" TEXT NOT NULL,
    "last_seen_claim_date" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_work_order_id" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "land_work_order_history_seen_pkey" PRIMARY KEY ("player")
);

-- AlterTable: Find Workers "Include buildings" (rent and buy), off by default.
ALTER TABLE "land_manager_config" ADD COLUMN "rental_include_buildings" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "buy_include_buildings" BOOLEAN NOT NULL DEFAULT false;
