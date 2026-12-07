/**
 * `GET vapi /land/buildings/wo/live?player=` — the work orders the player
 * *placed* (on any building) that are not claimed yet, plus the PP one Time
 * Crystal is worth. Orders other players placed on the player's buildings are
 * not in it: read those per plot (`SplBuildingPlot`).
 */
export interface SplBuildingWorkOrder {
  work_order_id: number;
  /** The building plot's total PP per hour when the order was placed. */
  work_order_pp: number;
  work_order_owner: string;
  item_type: string;
  item_symbol: string;
  destination_region_uid: string;
  building_owner: string;
  plot_id: number;
  /** PP the order needs after the building's level discount. */
  pp_required: number;
  total_pp_spent: number;
  time_crystal_pp_spent: number;
  time_crystals_used: number;
  start_date: string;
  end_date: string;
  /** 1 = finished (not claimed yet), 2 = running, 3 = queued. */
  status: number;
  total_quantity: number;
  player_quantity: number;
  kingdom_tax_quantity: number;
  transport_fee_quantity: number;
  rental_fee_quantity: number;
}

export interface SplBuildingWorkOrders {
  completed_count: number;
  active_count: number;
  pending_count: number;
  total_count: number;
  /** PP one Time Crystal adds to a work order. */
  time_crystal_value: number;
  orders: SplBuildingWorkOrder[];
}

/** A work order in a building's queue (`/land/buildings/plot/:plotId`). */
export interface SplBuildingPlotOrder {
  id: number;
  plot_id: number;
  /** Who placed it (the building owner or a renter). */
  player: string;
  item_type: string;
  item_symbol: string;
  destination_region_uid: string | null;
  /**
   * PP/h the building must keep while this order is queued; the owner can't
   * stake below it for other players' orders (own orders are exempt).
   */
  min_allowed_work_order_pp: number;
  pp_required: number;
  /** PP paid so far, Time Crystals included (updated at `last_pp_update`). */
  total_pp_spent: number;
  time_crystal_pp_spent: number;
  time_crystals_used: number;
  last_pp_update: string;
  total_quantity: number;
  /** What the order's player gets, after tax, transport and rent. */
  player_quantity: number;
  kingdom_tax_quantity: number;
  transport_fee_quantity: number;
  /** The building owner's share (0 on the owner's own orders). */
  rental_fee_quantity: number;
  created_date: string;
  start_date: string;
  end_date: string;
}

/** The finished building on a plot, with its settings and full queue. */
export interface SplCurrentBuilding {
  building_type: string;
  level: number;
  /** Base PP cap of the level (the foreman may lower it further). */
  building_base_pp_cap: number;
  worker_slots: number;
  max_queue_size: number;
  /** PP per hour the building works its queue with. */
  work_order_pp: number;
  /** Negative fraction off every order's PP at this level (-0.1 = 10% less). */
  work_order_pp_discount: number;
  is_active: boolean;
  is_rentable: boolean;
  /** Fraction, e.g. 0.05 = 5%. */
  rent_percent: number;
  min_items_in_work_order: number;
  max_items_in_work_order: number;
  max_work_order_hours: number;
  specializations: string[];
  /** Every order in the queue, whoever placed it; finished ones stay until claimed. */
  work_orders: SplBuildingPlotOrder[];
}

/** `GET vapi /land/buildings/plot/:plotId`. */
export interface SplBuildingPlot {
  construction: unknown;
  current_building: SplCurrentBuilding | null;
}

/**
 * `GET vapi /land/buildings/candidate` — a building that can make the asked
 * item and quantity: the player's own and other players' rentable ones. The
 * SPL site's work order screen uses it. Times are SPL's own queue estimate.
 */
export interface SplBuildingCandidate {
  plot_id: number;
  building_type: string;
  building_owner: string;
  region_uid: string;
  region_number: number;
  tract_number: number;
  plot_number: number;
  territory: string;
  /** The deed type, which decides the recipes ("River", "Forest", ...). */
  biome: string;
  building_level: number;
  is_rentable: boolean;
  /** Fraction of the output kept as rent, e.g. 0.05. */
  rent_percent: number;
  /** PP per hour the building works its queue with. */
  building_work_order_pp: number;
  min_items_in_work_order: number;
  max_items_in_work_order: number;
  max_work_order_hours: number;
  queued_orders: number;
  max_queue_size: number;
  work_order_pp_discount: number;
  /** Food discount inputs (see `workOrderFoodDiscount`). */
  grain_food_discount?: number;
  lite_food_discount?: number;
  total_base_pp_after_cap?: number;
  /** Run time of the asked quantity, in hours. */
  duration_hours: number;
  expected_start_date: string;
  expected_end_date: string;
}

export interface SplBuildingCandidates {
  total_candidates: number;
  /** PP one Time Crystal pays on a work order. */
  time_crystal_value: number;
  buildings: SplBuildingCandidate[];
}

/** The fields of `GET vapi /land/deeds/:plotId` the buildings views use. */
export interface SplDeedSummary {
  plot_id: number;
  deed_uid: string;
  player: string;
  region_uid: string;
  region_number: number;
  tract_number: number;
  plot_number: number;
  /** Decides the recipes ("River", "Forest", ...). */
  deed_type: string | null;
  tax_rate: string | null;
  building_type: string | null;
}

/** `GET vapi /land/resources/owned?player[&resource]` — regional resource balances. */
export interface SplOwnedResource {
  region_uid: string;
  region_number: number;
  region_name: string;
  resource_symbol: string;
  amount: number;
}

/**
 * One claimed work order (`GET vapi /land/buildings/wo/history?player=`),
 * last claimed first. Quantities are the order's split: what the player got
 * and every fee taken from `total_quantity`.
 */
export interface SplWorkOrderHistoryEntry {
  work_order_id: number;
  work_order_owner: string;
  /** "LR" (a resource, lands in the destination region) or "PB" (an item, lands in the balance). */
  item_type: string;
  item_symbol: string;
  /** Null for items (PB). */
  destination_region_uid: string | null;
  building_type: string;
  building_level: number;
  building_owner: string;
  plot_id: number;
  min_allowed_work_order_pp: number;
  total_pp_spent: number;
  time_crystal_pp_spent: number;
  time_crystals_used: number;
  total_quantity: number;
  player_quantity: number;
  uncaptured_tax_quantity: number;
  castle_tax_quantity: number;
  keep_tax_quantity: number;
  transport_fee_quantity: number;
  rental_fee_quantity: number;
  work_order_created_date: string;
  /** When the building started on it (after the queue ahead of it). */
  work_order_start_date: string;
  /** When it finished (sped up by Time Crystals: earlier than the original). */
  work_order_end_date: string;
  work_order_original_start_date: string;
  work_order_original_end_date: string;
  work_order_claim_date: string;
  /**
   * The claiming tx: `claim_work_orders` (by the player, or the building
   * owner settling renters' orders) or `place_work_order` (finished
   * instantly with Time Crystals and claimed right away).
   */
  claim_trx_id: string;
}

export interface SplWorkOrderHistory {
  /** All claimed orders of the player (the page holds at most `limit`). */
  total_count: number;
  orders: SplWorkOrderHistoryEntry[];
}
