"use server";

import { prisma } from "@/lib/prisma";
import {
  advancesSeenMark,
  type WorkOrderSeenMark,
} from "@/lib/shared/buildings/work-order-history";
import { getAuthStatus } from "../auth-actions";

/**
 * What the logged-in player has seen of their work order history (the
 * History badge on the Buildings page). The history itself is read in the
 * browser; only the mark lives here.
 */

async function sessionPlayer(): Promise<string | null> {
  const auth = await getAuthStatus();
  return auth.authenticated && auth.username ? auth.username : null;
}

/** The player's mark; null when they never opened the history. */
export async function getWorkOrderHistorySeen(): Promise<WorkOrderSeenMark | null> {
  const player = await sessionPlayer();
  if (!player) return null;
  const row = await prisma.landWorkOrderHistorySeen.findUnique({
    where: { player },
  });
  return row
    ? {
        claimDate: row.last_seen_claim_date.toISOString(),
        workOrderId: row.last_seen_work_order_id,
      }
    : null;
}

/**
 * Marks the history as seen up to `mark` (the last claimed order the player
 * was shown). The mark only moves forward; returns the stored one.
 */
export async function markWorkOrderHistorySeen(
  mark: WorkOrderSeenMark
): Promise<WorkOrderSeenMark | null> {
  const player = await sessionPlayer();
  if (!player) throw new Error("Not authenticated");
  const claimDate = new Date(mark.claimDate);
  if (
    Number.isNaN(claimDate.getTime()) ||
    !Number.isSafeInteger(mark.workOrderId)
  ) {
    throw new Error("Invalid work order mark");
  }
  // Not later than now (+ clock skew): a forged future date would hide
  // every new order until then.
  if (claimDate.getTime() > Date.now() + 5 * 60_000) {
    throw new Error("Invalid work order mark");
  }
  const current = await getWorkOrderHistorySeen();
  const next = {
    claimDate: claimDate.toISOString(),
    workOrderId: mark.workOrderId,
  };
  if (!advancesSeenMark(current, next)) return current;
  await prisma.landWorkOrderHistorySeen.upsert({
    where: { player },
    create: {
      player,
      last_seen_claim_date: claimDate,
      last_seen_work_order_id: mark.workOrderId,
    },
    update: {
      last_seen_claim_date: claimDate,
      last_seen_work_order_id: mark.workOrderId,
    },
  });
  return next;
}
