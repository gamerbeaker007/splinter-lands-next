import { ProductionPoints } from "@/types/productionPoints";

export type RegionActiveSummary = {
  totalActiveDeeds: number;
  activeEmpty: number;
  productionPoints: ProductionPoints;
  totalConstruction: number;
};

/** Activity summary key of building plots (they have no worksite token). */
export const BUILDINGS_ACTIVITY_KEY = "BUILDINGS";
