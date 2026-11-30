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

export type PlannerProductionInfo =
  | ProductionInfo
  | {
      resource: "ORE";
      consume: ResourceWithDEC[];
      produce: { resource: "ORE"; amount: number }[];
      netDEC: null;
    };
