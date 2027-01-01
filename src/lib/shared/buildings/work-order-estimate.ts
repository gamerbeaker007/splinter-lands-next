import type { WorkOrderRecipe } from "@/lib/shared/buildings/work-order-catalog";
import { formatInt } from "@/lib/formatters";

/**
 * PP one Time Crystal pays on a work order. SPL sends it only in `wo/live`,
 * and sends 0 there while the player has no orders, so this is the fallback.
 * Not the deed's `time_crystal_value` (1,000 on QA; that one is for deed
 * projects). Verified: QA order 95 paid 720,000 PP with 72 crystals, and the
 * SPL site shows 4 crystals max for a 36,000 PP order.
 */
export const WORK_ORDER_TIME_CRYSTAL_PP = 10_000;

/** Share of the output taken as transport fee when delivering to another region. */
export const WORK_ORDER_TRANSPORT_FEE = 0.05;

/**
 * Quantities are fractional with 3 decimals; SPL's Work Orders screen accepts
 * 1 to 100,000 items per order (`+qty.toFixed(3)`).
 */
export const WORK_ORDER_QTY_DECIMALS = 3;
export const WORK_ORDER_MIN_QTY = 1;
export const WORK_ORDER_MAX_QTY = 100_000;

/** Rationing Lite adds its food discount while base PP is at most this. */
export const RATIONING_LITE_MAX_BASE_PP = 20_000;
/** SPL never lets the food discount go below -99%. */
export const MIN_FOOD_DISCOUNT = -0.99;

export const MS_PER_HOUR = 3_600_000;

/** Hours from `fromMs` to `toMs`, never negative. */
export function hoursBetweenMs(fromMs: number, toMs: number): number {
  return Math.max(0, (toMs - fromMs) / MS_PER_HOUR);
}

/** To 3 decimals, as SPL sends quantities. */
export function roundQty(n: number): number {
  return Number(n.toFixed(WORK_ORDER_QTY_DECIMALS));
}

/**
 * Up to the next 0.001, the way SPL rounds every cost and fee part
 * (`Math.ceil(+(n * 1e3).toFixed(3)) / 1e3`; the inner toFixed drops float
 * noise so 36000.0000001 stays 36000).
 */
export function ceilQty(n: number): number {
  return roundQty(Math.ceil(Number((n * 1000).toFixed(3))) / 1000);
}

/**
 * The food discount a building's workers get, as SPL's Work Orders screen
 * applies it: `grain_food_discount`, plus `lite_food_discount` while the base
 * PP is at most `RATIONING_LITE_MAX_BASE_PP` (Rationing Lite); never below
 * `MIN_FOOD_DISCOUNT`. Negative = less.
 */
export function workOrderFoodDiscount(staking: {
  grain_food_discount?: number | null;
  lite_food_discount?: number | null;
  total_base_pp_after_cap?: number | null;
}): number {
  let discount = staking.grain_food_discount ?? 0;
  if (
    (staking.total_base_pp_after_cap ?? Infinity) <= RATIONING_LITE_MAX_BASE_PP
  ) {
    discount = roundQty(discount + (staking.lite_food_discount ?? 0));
  }
  return Math.max(MIN_FOOD_DISCOUNT, discount);
}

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
  return ceilQty(recipe.ppRequired * qty * (1 - discount));
}

/** One input for `qty` items (SPL rounds each up to 0.001). */
export function workOrderInput(perItem: number, qty: number): number {
  return ceilQty(perItem * qty);
}

/** Time Crystals beyond this add nothing: the order is already fully paid in PP. */
export function maxUsefulTimeCrystals(
  ppRequired: number,
  timeCrystalPp: number
): number {
  return timeCrystalPp > 0 ? Math.ceil(ppRequired / timeCrystalPp) : 0;
}

/**
 * The most whole Time Crystals to spend: what is useful, capped at what the
 * player owns; 0 while the balance is unknown.
 */
export function maxSpendableTimeCrystals(
  ppRequired: number,
  timeCrystalPp: number,
  owned: number | undefined
): number {
  return Math.min(
    maxUsefulTimeCrystals(ppRequired, timeCrystalPp),
    Math.floor(owned ?? 0)
  );
}

export interface WorkOrderTimeEstimate {
  ppRequired: number;
  /** PP the plot still has to produce after the Time Crystals. */
  ppToProduce: number;
  /** Hours the order itself runs once it reaches the front of the queue. */
  runHours: number;
  /** Hours until the orders ahead of it are done. */
  waitHours: number;
  /**
   * Hours until it is done. Never less than `waitHours`: Time Crystals can't
   * make an order jump the queue, an order ends no sooner than the one ahead.
   */
  totalHours: number;
  /** Time Crystals pay for all of the order's own run (it takes no time). */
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
  return {
    ppRequired: input.ppRequired,
    ppToProduce,
    runHours,
    waitHours: input.waitHours,
    totalHours: input.waitHours + runHours,
    instant: ppToProduce === 0,
  };
}

/**
 * Food the workers eat for an order: Time Crystals cut it in proportion to
 * the PP they pay (the inputs stay the same), then the building's food
 * discount (`workOrderFoodDiscount`, negative) applies. As SPL computes it.
 */
export function workOrderFood(
  foodPerUnit: number,
  qty: number,
  estimate: Pick<WorkOrderTimeEstimate, "ppRequired" | "ppToProduce">,
  foodDiscount = 0
): number {
  if (estimate.ppRequired <= 0) return 0;
  const ratio = Number((estimate.ppToProduce / estimate.ppRequired).toFixed(7));
  return roundQty(ceilQty(foodPerUnit * qty) * ratio * (1 + foodDiscount));
}

/** The `max_end_date` for an order whose estimate is `totalHours`. */
export function maxEndDateFor(now: Date, totalHours: number): Date {
  return new Date(
    now.getTime() + totalHours * MS_PER_HOUR * MAX_END_FACTOR + MAX_END_EXTRA_MS
  );
}

/** The part of a queued order the helpers below need. */
export interface QueuedOrder {
  start_date: string;
  end_date: string;
}

const endMs = (order: QueuedOrder) => new Date(order.end_date).getTime();

/** Hours the order takes from its start to its end. */
export function orderDurationHours(order: QueuedOrder): number {
  return hoursBetweenMs(new Date(order.start_date).getTime(), endMs(order));
}

/** Done but not claimed: these still sit in the building's queue. */
export function isOrderFinished(order: QueuedOrder, now: number): boolean {
  return endMs(order) <= now;
}

/** Hours until the last order in the queue ends (0 when nothing is running). */
export function queueWaitHours(queue: QueuedOrder[], now: number): number {
  const last = Math.max(now, ...queue.map(endMs));
  return hoursBetweenMs(now, last);
}

/**
 * PP an unfinished order still has to be worked: SPL's `pp_required` minus
 * `total_pp_spent` (Time Crystals included). SPL writes the spent PP only at
 * `last_pp_update`, so a running order also loses the time worked since then
 * at the building's current rate. A queued order doesn't depend on the rate,
 * so a restake since it was queued can't skew it.
 */
export function remainingOrderPp(
  order: QueuedOrder & {
    pp_required: number;
    total_pp_spent: number;
    last_pp_update: string;
  },
  ppPerHour: number,
  now: number
): number {
  if (isOrderFinished(order, now)) return 0;
  const started = Math.max(
    new Date(order.start_date).getTime(),
    new Date(order.last_pp_update).getTime() || 0
  );
  const workedHours = hoursBetweenMs(started, Math.min(now, endMs(order)));
  return Math.max(
    0,
    order.pp_required - order.total_pp_spent - workedHours * ppPerHour
  );
}

export interface WorkOrderOutput {
  /** Taxes on the output (castle, keep and burn). */
  tax: number;
  transport: number;
  rent: number;
  /** What the player receives. */
  net: number;
}

export interface WorkOrderFees {
  taxRate: number;
  /** Share the building owner keeps; 0 on your own building. */
  rentRate: number;
  /** LR output moved out of the building's region (PB items never are). */
  differentRegion: boolean;
}

/**
 * How `qty` produced units split on claim: tax, transport fee (other region)
 * and rent (another player's building), each a share of the full amount
 * rounded up to 0.001; the player gets the rest. As SPL computes it (QA:
 * 100 STEW → tax 10, transport 5, rent 5, player 80).
 */
export function workOrderOutput(
  input: WorkOrderFees & { qty: number }
): WorkOrderOutput {
  const part = (rate: number) => (rate > 0 ? ceilQty(input.qty * rate) : 0);
  const tax = part(input.taxRate);
  const transport = part(input.differentRegion ? WORK_ORDER_TRANSPORT_FEE : 0);
  const rent = part(input.rentRate);
  return {
    tax,
    transport,
    rent,
    net: roundQty(input.qty - tax - transport - rent),
  };
}

/**
 * The order quantity that leaves the player at least `net` after the fees:
 * net / (1 − tax − transport − rent), up to 0.001, then nudged up while SPL's
 * per-part rounding still leaves it short. E.g. 1 blueprint on your own
 * building → order 1.112 (tax 0.112).
 */
export function workOrderQtyForNet(
  input: WorkOrderFees & { net: number }
): number {
  if (input.net <= 0) return 0;
  const transport = input.differentRegion ? WORK_ORDER_TRANSPORT_FEE : 0;
  const keep = 1 - input.taxRate - transport - input.rentRate;
  if (keep <= 0) return Infinity;
  let qty = ceilQty(input.net / keep);
  for (let i = 0; i < 100; i++) {
    if (workOrderOutput({ ...input, qty }).net >= roundQty(input.net)) break;
    qty = roundQty(qty + 0.001);
  }
  return qty;
}

/**
 * The largest order quantity (3 decimals, up to `maxQty`) for which `fits`
 * holds; 0 when none does. `fits` must stay false once it turns false: costs
 * and run time only grow with the quantity.
 */
export function maxWorkOrderQty(
  fits: (qty: number) => boolean,
  maxQty: number = WORK_ORDER_MAX_QTY
): number {
  // Searched in whole steps of 0.001, so no float drift.
  const steps = 10 ** WORK_ORDER_QTY_DECIMALS;
  let low = 0;
  let high = Math.floor(roundQty(Math.min(maxQty, WORK_ORDER_MAX_QTY) * steps));
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid / steps)) low = mid;
    else high = mid - 1;
  }
  return low / steps;
}

/** A building owner's limits on the orders others place (`sm_set_building_props`). */
export interface WorkOrderLimits {
  minItems: number;
  maxItems: number;
  /** Longest run, in hours, the owner accepts for one order. */
  maxHours: number;
}

/**
 * Why SPL would refuse an order of `qty` whose run takes `runHours` (after
 * Time Crystals, as SPL's Work Orders screen checks it); null when it fits.
 */
export function workOrderFitIssue(
  qty: number,
  runHours: number,
  limits: WorkOrderLimits | null
): string | null {
  if (qty < WORK_ORDER_MIN_QTY) return `At least ${WORK_ORDER_MIN_QTY} item`;
  if (qty > WORK_ORDER_MAX_QTY) {
    return `At most ${formatInt(WORK_ORDER_MAX_QTY)} items`;
  }
  if (!limits) return null;
  if (qty < limits.minItems) return `At least ${limits.minItems} items`;
  if (qty > limits.maxItems) return `At most ${limits.maxItems} items`;
  if (runHours > limits.maxHours) {
    return `Runs longer than the owner's max of ${limits.maxHours} h`;
  }
  return null;
}
