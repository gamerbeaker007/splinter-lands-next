import { BuildingDetail, StakingDetail } from "@/generated/prisma/client";
import type { DeedRecord, SplDeed, WorksiteRecord } from "@/types/spl/deeds";
import { StakedAssets } from "./stakedAssets";
import { ProgressInfo } from "./progressInfo";
import { ProductionInfo } from "@/types/productionInfo";

export type DeedComplete = DeedRecord & {
  buildingDetail: BuildingDetail | null;
  worksiteDetail: WorksiteRecord | null;
  stakingDetail: StakingDetail | null;
  stakedAssets?: StakedAssets;
  progressInfo?: ProgressInfo;
  productionInfo?: ProductionInfo;
};

export type DeedWithStakedAssets = SplDeed & { stakedAssets: StakedAssets };
