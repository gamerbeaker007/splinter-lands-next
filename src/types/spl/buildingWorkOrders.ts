/**
 * `GET vapi /land/buildings/wo/live?player=` — the player's open (queued or
 * running) work orders, plus the PP one Time Crystal is worth in a building.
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
  /** 2 = in progress. */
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
