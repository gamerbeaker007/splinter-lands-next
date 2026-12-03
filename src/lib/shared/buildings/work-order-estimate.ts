import type { SplBuildingWorkOrder } from "@/types/spl/buildingWorkOrders";
import type { WorkOrderRecipe } from "@/lib/shared/buildings/work-order-catalog";

/** Share of the output taken as transport fee when delivering to another region. */
export const WORK_ORDER_TRANSPORT_FEE = 0.05;

/**
 * SPL accepts an order only if the building would finish it by `max_end_date`;
 * the SPL site sets it to 1.5x the estimate plus two minutes.
 */
const MAX_END_FACTOR = 1.5;
const MAX_END_EXTRA_MS = 2 * 60_000;

/** PP a work order needs after the building's level discount. */
export function workOrderPp(
  recipe: WorkOrderRecipe,
  qty: number,
  discount: number
): number {
  return recipe.ppRequired * qty * (1 - discount);
}

/** Time Crystals beyond this add nothing: the order is already fully paid in PP. */
export function maxUsefulTimeCrystals(
  ppRequired: number,
  timeCrystalPp: number
): number {
  return timeCrystalPp > 0 ? Math.ceil(ppRequired / timeCrystalPp) : 0;
}

export interface WorkOrderTimeEstimate {
  ppRequired: number;
  /** PP the plot still has to produce after the Time Crystals. */
  ppToProduce: number;
  /** Hours the order itself runs once it reaches the front of the queue. */
  runHours: number;
  /** Hours until the orders ahead of it are done. */
  waitHours: number;
  totalHours: number;
  /** Time Crystals pay for all of it, so it completes at once. */
  instant: boolean;
}

/** Null when the plot has no PP rate (no estimate possible). */
export function estimateWorkOrderTime(input: {
  ppRequired: number;
  ppPerHour: number;
  timeCrystals: number;
  timeCrystalPp: number;
  waitHours: number;
}): WorkOrderTimeEstimate | null {
  const ppToProduce = Math.max(
    0,
    input.ppRequired - input.timeCrystals * input.timeCrystalPp
  );
  if (ppToProduce > 0 && input.ppPerHour <= 0) return null;
  const runHours = ppToProduce > 0 ? ppToProduce / input.ppPerHour : 0;
  const instant = ppToProduce === 0;
  return {
    ppRequired: input.ppRequired,
    ppToProduce,
    runHours,
    waitHours: instant ? 0 : input.waitHours,
    totalHours: instant ? 0 : input.waitHours + runHours,
    instant,
  };
}

/** The `max_end_date` for an order whose estimate is `totalHours`. */
export function maxEndDateFor(now: Date, totalHours: number): Date {
  return new Date(
    now.getTime() + totalHours * 3_600_000 * MAX_END_FACTOR + MAX_END_EXTRA_MS
  );
}

/** Orders still occupying the queue (finished ones free their space). */
export function openOrdersOnPlot(
  orders: SplBuildingWorkOrder[],
  plotId: number,
  now: number
): SplBuildingWorkOrder[] {
  return orders.filter(
    (order) =>
      order.plot_id === plotId && new Date(order.end_date).getTime() > now
  );
}

/** Hours until the last queued order on the plot ends (0 when the queue is empty). */
export function queueWaitHours(
  orders: SplBuildingWorkOrder[],
  plotId: number,
  now: number
): number {
  const ends = openOrdersOnPlot(orders, plotId, now).map((order) =>
    new Date(order.end_date).getTime()
  );
  return ends.length === 0 ? 0 : (Math.max(...ends) - now) / 3_600_000;
}

export interface WorkOrderOutput {
  /** Taxes on the output (castle, keep and burn). */
  tax: number;
  transport: number;
  rent: number;
  /** What the player receives. */
  net: number;
}

/**
 * How `qty` produced units split on claim: transport fee (other region), rent
 * (another player's building) and tax, all as shares of the full amount.
 */
export function workOrderOutput(input: {
  qty: number;
  taxRate: number;
  rentRate: number;
  differentRegion: boolean;
}): WorkOrderOutput {
  const tax = input.qty * input.taxRate;
  const transport = input.differentRegion
    ? input.qty * WORK_ORDER_TRANSPORT_FEE
    : 0;
  const rent = input.qty * input.rentRate;
  return { tax, transport, rent, net: input.qty - tax - transport - rent };
}
