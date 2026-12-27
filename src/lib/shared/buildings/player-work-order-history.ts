import { isOrderFinished } from "@/lib/shared/buildings/work-order-estimate";
import { periodStart } from "@/lib/shared/chartPeriod";
import {
  RESOURCE_GROUPS,
  resourceGroupOf,
  type ResourceGroupId,
  resourceRank,
} from "@/lib/shared/resourceGroups";
import type { Prices } from "@/types/price";
import type {
  SplCurrentBuilding,
  SplWorkOrderHistoryEntry,
} from "@/types/spl/buildingWorkOrders";

/**
 * Pure calculations of the Work Order History page (Player Overview).
 *
 * SPL pays rent in the item the order makes, not in DEC (checked against a
 * `claim_work_orders` tx: the owner gets `rental_fee_quantity` of the item).
 * Every DEC amount here is that quantity at the current trade hub price; a
 * fee in an item without a price stays `null` and is reported separately,
 * never counted as 0.
 *
 * `wo/history` only holds claimed orders. Running, queued and finished but
 * unclaimed ones come from the building's queue. All days are UTC.
 */

export const playerWorkOrderHistoryHref = (player: string, plotId?: number) => {
  const params = new URLSearchParams({ player });
  if (plotId !== undefined) params.set("plot_id", String(plotId));
  return `/player-overview/work-orders?${params}`;
};

/** A positive plot id from the URL, else null. */
export function parsePlotId(value: string | null): number | null {
  return value && /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null;
}

export type PlayerWorkOrderStatus =
  "running" | "queued" | "unclaimed" | "claimed";

export interface PlayerWorkOrder {
  id: number;
  plotId: number;
  /** The building that made it (not what stands there now); null: SPL didn't say. */
  buildingType: string | null;
  buildingLevel: number | null;
  renter: string;
  /** Placed by the building's owner: own production, never rental income. */
  isOwn: boolean;
  symbol: string;
  /** Everything the order makes, before tax and fees. */
  quantity: number;
  status: PlayerWorkOrderStatus;
  /** The owner's rent, in units of `symbol`. */
  feeQuantity: number;
  /** The rent at the current price; null when the item has no DEC price. */
  feeDec: number | null;
  createdDate: string;
  /** When it finished, or will finish while it is still open. */
  endDate: string;
}

const isOpen = (order: PlayerWorkOrder) =>
  order.status === "running" || order.status === "queued";

/** RESEARCH is listed at 0 because it can't be traded: that is no price either. */
function feeValue(quantity: number, symbol: string, prices: Prices | null) {
  if (quantity === 0) return 0;
  const price = prices?.[symbol];
  return price ? quantity * price : null;
}

/**
 * One row per order id: claimed orders of the player's time as owner, plus
 * the current queues. An order in both (claimed between the two reads) counts
 * as claimed.
 */
export function buildPlayerWorkOrders(input: {
  player: string;
  histories: Iterable<readonly SplWorkOrderHistoryEntry[]>;
  /** Plot → the player's building there; null when it couldn't be read. */
  plots: Record<number, SplCurrentBuilding | null>;
  prices: Prices | null;
  nowMs: number;
}): PlayerWorkOrder[] {
  const player = input.player.toLowerCase();
  const orders = new Map<number, PlayerWorkOrder>();
  for (const history of input.histories) {
    for (const entry of history) {
      // Made for an earlier owner of the plot.
      if (entry.building_owner.toLowerCase() !== player) continue;
      orders.set(entry.work_order_id, {
        id: entry.work_order_id,
        plotId: entry.plot_id,
        buildingType: entry.building_type || null,
        buildingLevel: entry.building_level ?? null,
        renter: entry.work_order_owner,
        isOwn: entry.work_order_owner.toLowerCase() === player,
        symbol: entry.item_symbol,
        quantity: entry.total_quantity,
        status: "claimed",
        feeQuantity: entry.rental_fee_quantity,
        feeDec: feeValue(
          entry.rental_fee_quantity,
          entry.item_symbol,
          input.prices
        ),
        createdDate: entry.work_order_created_date,
        endDate: entry.work_order_end_date,
      });
    }
  }
  for (const building of Object.values(input.plots)) {
    for (const order of building?.work_orders ?? []) {
      if (orders.has(order.id)) continue;
      orders.set(order.id, {
        id: order.id,
        plotId: order.plot_id,
        buildingType: building!.building_type || null,
        buildingLevel: building!.level ?? null,
        renter: order.player,
        isOwn: order.player.toLowerCase() === player,
        symbol: order.item_symbol,
        quantity: order.total_quantity,
        status: isOrderFinished(order, input.nowMs)
          ? "unclaimed"
          : Date.parse(order.start_date) <= input.nowMs
            ? "running"
            : "queued",
        feeQuantity: order.rental_fee_quantity,
        feeDec: feeValue(
          order.rental_fee_quantity,
          order.item_symbol,
          input.prices
        ),
        createdDate: order.created_date,
        endDate: order.end_date,
      });
    }
  }
  return [...orders.values()];
}

// ── Filters ───────────────────────────────────────────────────────────────

export const DATE_RANGES = [
  { id: "today", label: "Today", days: 1 },
  { id: "7d", label: "Last 7 days", days: 7 },
  { id: "30d", label: "Last 30 days", days: 30 },
  { id: "90d", label: "Last 90 days", days: 90 },
  { id: "all", label: "All time", days: null },
] as const;
export type DateRangeId = (typeof DATE_RANGES)[number]["id"];

const DAY_MS = 86_400_000;
const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** First UTC day of the range (today included), or null for all time. */
export function rangeStartDay(range: DateRangeId, nowMs: number) {
  const days = DATE_RANGES.find((r) => r.id === range)!.days;
  return days === null ? null : utcDay(nowMs - (days - 1) * DAY_MS);
}

/** By plot and by the building that made the order; empty/null = all. */
export function filterOrdersByBuilding(
  orders: PlayerWorkOrder[],
  plotId: number | null,
  types: readonly string[]
): PlayerWorkOrder[] {
  return orders.filter(
    (order) =>
      (plotId === null || order.plotId === plotId) &&
      (types.length === 0 ||
        (order.buildingType !== null && types.includes(order.buildingType)))
  );
}

/** By the day it finished. Open orders belong to now, so to every range. */
export function filterOrdersByRange(
  orders: PlayerWorkOrder[],
  range: DateRangeId,
  nowMs: number
): PlayerWorkOrder[] {
  const start = rangeStartDay(range, nowMs);
  if (start === null) return orders;
  return orders.filter(
    (order) => isOpen(order) || order.endDate.slice(0, 10) >= start
  );
}

// ── Totals ────────────────────────────────────────────────────────────────

const rentals = (orders: PlayerWorkOrder[]) => orders.filter((o) => !o.isOwn);
const isEarned = (order: PlayerWorkOrder) =>
  order.status === "claimed" || order.status === "unclaimed";
const sumDec = (orders: PlayerWorkOrder[]) =>
  orders.reduce((sum, order) => sum + (order.feeDec ?? 0), 0);

export interface CurrentOrderStatus {
  /** Every order in the queues, the owner's own included. */
  running: number;
  queued: number;
  /** Rent of the running rental orders. */
  pendingDec: number;
  /** Finished rental orders whose rent isn't paid out yet. */
  unclaimedOrders: number;
  unclaimedDec: number;
}

/** What is going on now: pass orders without the date filter. */
export function currentOrderStatus(
  orders: PlayerWorkOrder[]
): CurrentOrderStatus {
  const rented = rentals(orders);
  const unclaimed = rented.filter(
    (o) => o.status === "unclaimed" && o.feeQuantity > 0
  );
  return {
    running: orders.filter((o) => o.status === "running").length,
    queued: orders.filter((o) => o.status === "queued").length,
    pendingDec: sumDec(rented.filter((o) => o.status === "running")),
    unclaimedOrders: unclaimed.length,
    unclaimedDec: sumDec(unclaimed),
  };
}

export interface RentalTotals {
  /** Every order, the owner's own included. */
  allOrders: number;
  /** Orders placed by other players. */
  orders: number;
  renters: number;
  claimedDec: number;
}

export function rentalTotals(orders: PlayerWorkOrder[]): RentalTotals {
  const rented = rentals(orders);
  return {
    allOrders: orders.length,
    orders: rented.length,
    renters: new Set(rented.map((o) => o.renter.toLowerCase())).size,
    claimedDec: sumDec(rented.filter((o) => o.status === "claimed")),
  };
}

/** Rent that has no DEC value, per item: left out of every DEC total. */
export function unpricedFees(
  orders: PlayerWorkOrder[]
): { symbol: string; quantity: number }[] {
  const bySymbol = new Map<string, number>();
  for (const order of rentals(orders)) {
    if (order.feeDec !== null) continue;
    bySymbol.set(
      order.symbol,
      (bySymbol.get(order.symbol) ?? 0) + order.feeQuantity
    );
  }
  return [...bySymbol].map(([symbol, quantity]) => ({ symbol, quantity }));
}

export interface FeeTotals {
  orders: number;
  /** Claimed plus unclaimed. */
  earnedDec: number;
  claimedDec: number;
  unclaimedDec: number;
  /** Rent of orders still running; not earned yet. */
  pendingDec: number;
  /** Some of this rent has no DEC price. */
  hasUnpriced: boolean;
}

/** Rental orders grouped by `keyOf`, highest earned fees first. */
function topBy(
  orders: PlayerWorkOrder[],
  keyOf: (order: PlayerWorkOrder) => string,
  limit: number
): (FeeTotals & { key: string; first: PlayerWorkOrder })[] {
  const groups = new Map<string, PlayerWorkOrder[]>();
  for (const order of rentals(orders)) {
    const key = keyOf(order);
    const list = groups.get(key);
    if (list) list.push(order);
    else groups.set(key, [order]);
  }
  return [...groups]
    .map(([key, list]) => {
      const dec = (status: PlayerWorkOrderStatus) =>
        sumDec(list.filter((o) => o.status === status));
      const claimedDec = dec("claimed");
      const unclaimedDec = dec("unclaimed");
      return {
        key,
        first: list[0],
        orders: list.length,
        earnedDec: claimedDec + unclaimedDec,
        claimedDec,
        unclaimedDec,
        pendingDec: dec("running"),
        hasUnpriced: list.some((o) => o.feeDec === null),
      };
    })
    .sort(
      (a, b) =>
        b.earnedDec - a.earnedDec ||
        b.orders - a.orders ||
        a.key.localeCompare(b.key)
    )
    .slice(0, limit);
}

export const topRenters = (orders: PlayerWorkOrder[], limit = 10) =>
  topBy(orders, (order) => order.renter, limit).map(({ first, ...totals }) => ({
    ...totals,
    renter: first.renter,
  }));

/** A plot rebuilt as another building counts as two buildings. */
export const topBuildings = (orders: PlayerWorkOrder[], limit = 10) =>
  topBy(
    orders,
    (order) => `${order.plotId}|${order.buildingType ?? ""}`,
    limit
  ).map(({ first, ...totals }) => ({
    ...totals,
    plotId: first.plotId,
    buildingType: first.buildingType,
  }));

export interface ItemRent {
  symbol: string;
  orders: number;
  /** Rent earned in this item, claimed or not. */
  quantity: number;
  /** Value of `quantity`; null when the item has no DEC price. */
  earnedDec: number | null;
  /** The part that is claimed; null when the item has no DEC price. */
  claimedDec: number | null;
}

/** Earned rent per item, largest quantity first. Open orders earned nothing yet. */
export function rentByItem(orders: PlayerWorkOrder[]): ItemRent[] {
  const bySymbol = new Map<string, PlayerWorkOrder[]>();
  for (const order of rentals(orders)) {
    if (!isEarned(order) || order.feeQuantity <= 0) continue;
    const list = bySymbol.get(order.symbol);
    if (list) list.push(order);
    else bySymbol.set(order.symbol, [order]);
  }
  return [...bySymbol]
    .map(([symbol, list]) => {
      const priced = list.every((o) => o.feeDec !== null);
      return {
        symbol,
        orders: list.length,
        quantity: list.reduce((sum, o) => sum + o.feeQuantity, 0),
        earnedDec: priced ? sumDec(list) : null,
        claimedDec: priced
          ? sumDec(list.filter((o) => o.status === "claimed"))
          : null,
      };
    })
    .sort(
      (a, b) => b.quantity - a.quantity || a.symbol.localeCompare(b.symbol)
    );
}

// ── Series ────────────────────────────────────────────────────────────────

/** Past this many days, bars are grouped per week. */
const MAX_DAILY_BUCKETS = 120;

export interface RentalSeries {
  unit: "day" | "week";
  /** Every bucket from the first to the last, empty ones included. */
  dates: string[];
  earnedDec: number[];
  cumulativeDec: number[];
  /** Per resource category, in display order; values line up with `dates`. */
  groups: {
    id: ResourceGroupId;
    label: string;
    dec: number[];
    resources: number[];
    orders: number[];
  }[];
}

/** Finished rental orders (claimed or not) by the day they finished. */
export function rentalSeries(orders: PlayerWorkOrder[]): RentalSeries {
  const finished = rentals(orders).filter(isEarned);
  const days = finished.map((order) => order.endDate.slice(0, 10)).sort();
  if (days.length === 0) {
    return {
      unit: "day",
      dates: [],
      earnedDec: [],
      cumulativeDec: [],
      groups: [],
    };
  }
  const span = (Date.parse(days.at(-1)!) - Date.parse(days[0])) / DAY_MS;
  const unit = span >= MAX_DAILY_BUCKETS ? "week" : "day";
  const bucketOf = (day: string) =>
    periodStart(day, unit === "week" ? "weekly" : "daily");
  const step = unit === "week" ? 7 * DAY_MS : DAY_MS;
  const dates: string[] = [];
  const last = Date.parse(bucketOf(days.at(-1)!));
  for (let ms = Date.parse(bucketOf(days[0])); ms <= last; ms += step) {
    dates.push(utcDay(ms));
  }
  const index = new Map(dates.map((date, i) => [date, i]));
  const zeros = () => dates.map(() => 0);

  const earnedDec = zeros();
  const groups = [
    ...RESOURCE_GROUPS.map(({ id, label }) => ({ id, label })),
    { id: "other" as const, label: "Other" },
  ].map(({ id, label }) => ({
    id: id as ResourceGroupId,
    label: label as string,
    dec: zeros(),
    resources: zeros(),
    orders: zeros(),
  }));
  for (const order of finished) {
    const i = index.get(bucketOf(order.endDate.slice(0, 10)))!;
    const group = groups.find((g) => g.id === resourceGroupOf(order.symbol))!;
    earnedDec[i] += order.feeDec ?? 0;
    group.dec[i] += order.feeDec ?? 0;
    group.resources[i] += order.quantity;
    group.orders[i] += 1;
  }
  let total = 0;
  return {
    unit,
    dates,
    earnedDec,
    cumulativeDec: earnedDec.map((dec) => (total += dec)),
    groups: groups.filter((group) => group.orders.some((n) => n > 0)),
  };
}

export interface OwnProduction {
  symbol: string;
  quantity: number;
  orders: number;
}

/** What the owner made in their own buildings (finished orders only). */
export function ownProduction(orders: PlayerWorkOrder[]): OwnProduction[] {
  const bySymbol = new Map<string, OwnProduction>();
  for (const order of orders) {
    if (!order.isOwn || !isEarned(order)) continue;
    const row = bySymbol.get(order.symbol) ?? {
      symbol: order.symbol,
      quantity: 0,
      orders: 0,
    };
    row.quantity += order.quantity;
    row.orders += 1;
    bySymbol.set(order.symbol, row);
  }
  return [...bySymbol.values()].sort(
    (a, b) =>
      resourceRank(a.symbol) - resourceRank(b.symbol) ||
      a.symbol.localeCompare(b.symbol)
  );
}
