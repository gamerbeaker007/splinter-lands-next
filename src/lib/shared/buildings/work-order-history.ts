import { hoursBetweenMs } from "@/lib/shared/buildings/work-order-estimate";
import type { SplWorkOrderHistoryEntry } from "@/types/spl/buildingWorkOrders";

/**
 * The newest claimed work order the player has seen in their history. SPL
 * sorts the history by claim date, last first, and only ever adds to it, so
 * everything claimed after this mark is unread. Orders claimed together (one
 * tx) share a claim date: seeing one of them counts for all.
 */
export interface WorkOrderSeenMark {
  /** ISO date of the order's `work_order_claim_date`. */
  claimDate: string;
  workOrderId: number;
}

/** Only the first page is counted; the badge shows "99+" past that. */
export const UNREAD_COUNT_PAGE = 100;

/** Claimed after the mark (never seen anything: everything is unread). */
export function isUnreadOrder(
  order: Pick<SplWorkOrderHistoryEntry, "work_order_claim_date">,
  seen: WorkOrderSeenMark | null
): boolean {
  if (!seen) return true;
  return Date.parse(order.work_order_claim_date) > Date.parse(seen.claimDate);
}

export function countUnreadOrders(
  orders: Pick<SplWorkOrderHistoryEntry, "work_order_claim_date">[],
  seen: WorkOrderSeenMark | null
): number {
  return orders.filter((order) => isUnreadOrder(order, seen)).length;
}

/** The mark for a page read newest-first: its last claimed order. */
export function seenMarkOf(
  orders: Pick<
    SplWorkOrderHistoryEntry,
    "work_order_claim_date" | "work_order_id"
  >[]
): WorkOrderSeenMark | null {
  let newest: WorkOrderSeenMark | null = null;
  for (const order of orders) {
    if (!newest || isUnreadOrder(order, newest)) {
      newest = {
        claimDate: order.work_order_claim_date,
        workOrderId: order.work_order_id,
      };
    }
  }
  return newest;
}

/** Whether `next` moves the mark forward (it never goes back). */
export function advancesSeenMark(
  current: WorkOrderSeenMark | null,
  next: WorkOrderSeenMark
): boolean {
  return isUnreadOrder({ work_order_claim_date: next.claimDate }, current);
}

export interface WorkOrderShare {
  label: string;
  quantity: number;
}

/**
 * Where the order's output went, as SPL's history shows it: what the player
 * received first, then each fee that took something (zeros left out).
 */
export function workOrderShares(
  order: SplWorkOrderHistoryEntry
): WorkOrderShare[] {
  const shares: WorkOrderShare[] = [
    { label: "To you", quantity: order.player_quantity },
    { label: "Taxes (Uncaptured)", quantity: order.uncaptured_tax_quantity },
    { label: "Taxes (Castle)", quantity: order.castle_tax_quantity },
    { label: "Taxes (Keep)", quantity: order.keep_tax_quantity },
    { label: "Transport Fee", quantity: order.transport_fee_quantity },
    { label: "Rental Fee", quantity: order.rental_fee_quantity },
  ];
  return shares.filter((share, i) => i === 0 || share.quantity > 0);
}

/** Every tax of the order (uncaptured, castle and keep). */
export function workOrderTax(order: SplWorkOrderHistoryEntry): number {
  return (
    order.uncaptured_tax_quantity +
    order.castle_tax_quantity +
    order.keep_tax_quantity
  );
}

export interface WorkOrderTimes {
  /** Waiting in the building's queue (placed → started), in hours. */
  queuedHours: number;
  /** The building working on it (started → finished), in hours. */
  workHours: number;
  /** Finished → claimed, in hours. */
  unclaimedHours: number;
  /** Time Crystals took it from the original end to the actual end, in hours. */
  savedHours: number;
}

const hoursBetween = (from: string, to: string) =>
  hoursBetweenMs(Date.parse(from), Date.parse(to));

/**
 * Finished the moment it was placed: Time Crystals were used and no time
 * passed from placing to finishing. Not inferable from the claiming tx: any
 * `place_work_order` on a building also claims its finished orders.
 */
export function isInstantWorkOrder(order: SplWorkOrderHistoryEntry): boolean {
  return (
    order.time_crystals_used > 0 &&
    hoursBetween(order.work_order_created_date, order.work_order_end_date) <= 0
  );
}

export function workOrderTimes(
  order: SplWorkOrderHistoryEntry
): WorkOrderTimes {
  return {
    queuedHours: hoursBetween(
      order.work_order_created_date,
      order.work_order_start_date
    ),
    workHours: hoursBetween(
      order.work_order_start_date,
      order.work_order_end_date
    ),
    unclaimedHours: hoursBetween(
      order.work_order_end_date,
      order.work_order_claim_date
    ),
    savedHours: hoursBetween(
      order.work_order_end_date,
      order.work_order_original_end_date
    ),
  };
}
