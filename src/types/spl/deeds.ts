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

/** Raw SPL rows: timestamps are strings (Prisma's database rows use Date). */
export type SplDeed = ApiDates<Deed>;
export type SplWorksiteDetail = ApiDates<WorksiteDetail>;

/** A deed or worksite from either source: the database or a raw SPL read. */
export type DeedRecord = SharedDates<Deed>;
export type WorksiteRecord = SharedDates<WorksiteDetail>;

/** `GET vapi /land/deeds` (player, region or market list), validated by `parseDeedsResponse`. */
export type SplDeedsResponse = {
  deeds: SplDeed[];
  building_details: BuildingDetail[];
  worksite_details: SplWorksiteDetail[];
  staking_details: StakingDetail[];
};
