import { Resource } from "@/constants/resource/resource";

export type ResourceWithDEC = {
  resource: Resource;
  amount: number;
  buyPriceDEC: number;
  sellPriceDEC: number;
};

export type ProductionInfo = {
  resource: Resource;
  consume: ResourceWithDEC[]; // zero, one, or multiple resources
  produce: ResourceWithDEC[]; // only one resource produced, or null if nothing
  netDEC: number;
};

/** Worksite production as calcProductionInfo reports it: mixed ore unsplit. */
export type WorksiteProductionInfo =
  | ProductionInfo
  | {
      resource: "ORE";
      consume: ResourceWithDEC[];
      produce: { resource: "ORE"; amount: number }[];
      netDEC: null;
    };

/**
 * What the planner shows: after the region tax, ore split into the individual
 * ores (minimum-case estimate), and TRIFOIL for keeps and castles. Every row
 * is priced, so netDEC is always known.
 */
export type PlannerProductionInfo = ProductionInfo;
