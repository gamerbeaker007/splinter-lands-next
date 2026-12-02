import {
  BuildingDetail,
  Deed,
  WorksiteDetail,
  StakingDetail,
} from "@/generated/prisma/client";
import { StakedAssets } from "./stakedAssets";
import { ProgressInfo } from "./progressInfo";
import { ProductionInfo } from "@/types/productionInfo";

export type DeedComplete = Deed & {
  buildingDetail: BuildingDetail | null;
  worksiteDetail: WorksiteDetail | null;
  stakingDetail: StakingDetail | null;
  stakedAssets?: StakedAssets;
  progressInfo?: ProgressInfo;
  productionInfo?: ProductionInfo;
};

export type DeedWithStakedAssets = Deed & { stakedAssets: StakedAssets };
