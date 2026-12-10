import type { SplCurrentBuilding } from "@/types/spl/buildingWorkOrders";

/** Construction returned by `GET vapi /land/buildings/plot/:plotId?construction=1`. */
export interface SplBuildingConstruction {
  building_type: string;
  project_type: string;
  pp_required: number;
  pp_spent: number;
  pp_staked: number;
  projected_end: string | null;
  last_updated_date: string;
  specialization: string | null;
}

/** `GET vapi /land/buildings/plot/:plotId`. */
export interface SplBuildingPlot {
  construction: SplBuildingConstruction | null;
  current_building: SplCurrentBuilding | null;
}
