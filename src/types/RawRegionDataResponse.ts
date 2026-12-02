import {
  BuildingDetail,
  Deed,
  StakingDetail,
  WorksiteDetail,
} from "@/generated/prisma/client";

export type RawRegionDataResponse = {
  deeds: Deed[];
  building_details: BuildingDetail[];
  worksite_details: WorksiteDetail[];
  staking_details: StakingDetail[];
};
