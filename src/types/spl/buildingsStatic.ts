/**
 * `GET vapi /land/buildings/static` — the static building definitions:
 * construction costs, work-order discounts and recipes, each given per biome
 * (plus a `Default` biome).
 *
 * `type` is the token kind: `LR` = land resource, `PB` = player balance
 * (DEC, vouchers, cinder, blueprints, crafted items).
 */
export type SplBuildingTokenType = "LR" | "PB";

export interface SplBuildingTokenAmount {
  qty: number;
  symbol: string;
  type: SplBuildingTokenType;
}

export interface SplBuildingConstructionCost {
  biome: string;
  /** Food type for construction; the amount is not in the response. */
  food_symbol: string;
  construction_cost: SplBuildingTokenAmount[];
}

export interface SplBuildingRecipe {
  output_symbol: string;
  type: SplBuildingTokenType;
  pp_required: number;
  /** Worker food per unit produced. */
  food_required: number;
  food_symbol: string;
  inputs: SplBuildingTokenAmount[];
}

export interface SplBuildingRecipes {
  biome: string;
  /** Only the recipes this level unlocks; lower-level recipes stay available. */
  recipes: SplBuildingRecipe[];
}

export interface SplBuildingLevel {
  level: number;
  construction_pp_required: number;
  max_queue_size: number;
  total_base_pp_cap: number;
  work_order_pp_boost: number;
  /** Negative fraction: -0.1 = 10% off work-order PP. */
  work_order_pp_discount: number;
  worker_slots: number;
  cost_per_biome: SplBuildingConstructionCost[];
  recipes_per_biome: SplBuildingRecipes[];
}

export interface SplBuildingStatic {
  name: string;
  shorthand: string;
  can_specialize: boolean;
  levels: SplBuildingLevel[];
}

export interface SplBuildingsStaticResponse {
  status: string;
  data: SplBuildingStatic[];
}
