import type {
  BuildingDetail,
  Deed,
  StakingDetail,
  WorksiteDetail,
} from "@/generated/prisma/client";

type ApiDates<T> = {
  [K in keyof T]: T[K] extends Date
    ? string
    : T[K] extends Date | null
      ? string | null
      : T[K];
};

type SharedDates<T> = {
  [K in keyof T]: T[K] extends Date
    ? Date | string
    : T[K] extends Date | null
      ? Date | string | null
      : T[K];
};

/** SPL timestamps are strings; Prisma's database rows use Date objects. */
export type RawDeed = ApiDates<Deed>;
export type RawWorksiteDetail = ApiDates<WorksiteDetail>;
export type DeedData = SharedDates<Deed>;
export type WorksiteData = SharedDates<WorksiteDetail>;

export type RawRegionDataResponse = {
  deeds: RawDeed[];
  building_details: BuildingDetail[];
  worksite_details: RawWorksiteDetail[];
  staking_details: StakingDetail[];
};
