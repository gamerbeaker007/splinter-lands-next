-- AlterTable
ALTER TABLE "resource_tracking" ADD COLUMN     "costs_per_hour" JSONB;

-- Historical total_supply values contain regional balances only. The new
-- breakdown is nullable so those snapshots retain their original meaning.
ALTER TABLE "resource_supply"
  ALTER COLUMN "total_supply" TYPE DECIMAL(65,30),
  ADD COLUMN "in_region" DECIMAL(65,30),
  ADD COLUMN "in_lp" DECIMAL(65,30);

-- AlterTable
ALTER TABLE "player_production_summary"
  ALTER COLUMN "total_dec" DROP NOT NULL,
  ALTER COLUMN "dec_grain" DROP NOT NULL,
  ALTER COLUMN "dec_wood" DROP NOT NULL,
  ALTER COLUMN "dec_stone" DROP NOT NULL,
  ALTER COLUMN "dec_iron" DROP NOT NULL,
  ALTER COLUMN "dec_research" DROP NOT NULL,
  ALTER COLUMN "dec_aura" DROP NOT NULL,
  ALTER COLUMN "dec_sps" DROP NOT NULL,
  ADD COLUMN "net_resources" JSONB,
  ADD COLUMN "dec_resources" JSONB,
  ADD COLUMN "unpriced_resources" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "resource_hub_metrics" ADD COLUMN     "is_external_resource" BOOLEAN,
ALTER COLUMN "grain_equivalent" DROP NOT NULL,
ALTER COLUMN "factor" DROP NOT NULL;

-- AlterTable
ALTER TABLE "deed" ADD COLUMN     "building_type" TEXT,
ADD COLUMN     "project_type" TEXT,
ADD COLUMN     "structure_type" TEXT;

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
