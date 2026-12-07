import { BuildingDetail, StakingDetail } from "@/generated/prisma/client";
import type {
  DeedData,
  RawDeed,
  WorksiteData,
} from "@/types/RawRegionDataResponse";
import { StakedAssets } from "./stakedAssets";
import { ProgressInfo } from "./progressInfo";
import { ProductionInfo } from "@/types/productionInfo";

export type DeedComplete = DeedData & {
  buildingDetail: BuildingDetail | null;
  worksiteDetail: WorksiteData | null;
  stakingDetail: StakingDetail | null;
  stakedAssets?: StakedAssets;
  progressInfo?: ProgressInfo;
  productionInfo?: ProductionInfo;
};

export type DeedWithStakedAssets = RawDeed & { stakedAssets: StakedAssets };
