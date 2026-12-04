import {
  type BuildingBasePpCheck,
  foremanBasePpCap,
  type ForemanCandidate,
} from "@/lib/shared/buildings/foreman";
import { isOrderFinished } from "@/lib/shared/buildings/work-order-estimate";

/**
 * SPL's rules for staking on a building plot (from the SPL developers), so a
 * staking change SPL would refuse is caught before it is signed:
 * - Delegated and rented cards can't be used once building rules apply: the
 *   plot has or is constructing a building, or is switching back to a
 *   worksite. (Also on a rentable building or one with other players'
 *   orders, which only exist on building plots.)
 * - Runi can't be used on buildings.
 * - With other players' orders queued, total production may not drop below
 *   the highest `min_allowed_work_order_pp` of those orders (own orders are
 *   exempt).
 * - A change that raises the plot's DEC staking requirement (e.g. removing a
 *   Dark Discount card) needs that extra DEC in the player's balance.
 * Pure: the Configure panel feeds it the staged change.
 */

export interface StakeOwnerLike {
  /** The card's owner; unknown counts as the player's own. */
  owner?: string;
}

/** Delegated in or rented: the card belongs to another account. */
export function isBorrowedCard(card: StakeOwnerLike, player: string): boolean {
  return (
    !!card.owner &&
    !!player &&
    card.owner.toLowerCase() !== player.toLowerCase()
  );
}

/** Has, is constructing, or is switching away from a building. */
export function buildingRulesApply(deed: {
  buildingDetail: { building_type?: string | null } | null;
}): boolean {
  return !!deed.buildingDetail?.building_type;
}

export interface QueuedOrderPp {
  player: string;
  start_date: string;
  end_date: string;
  /** PP/h the building must keep for this order; absent on older reads. */
  min_allowed_work_order_pp?: number | null;
}

/**
 * The lowest production (PP/h) the building may drop to: the highest minimum
 * of the unfinished orders other players queued; 0 when there are none.
 */
export function minAllowedWorkOrderPp(
  queue: QueuedOrderPp[],
  owner: string,
  nowMs: number
): number {
  return queue
    .filter(
      (order) =>
        order.player.toLowerCase() !== owner.toLowerCase() &&
        !isOrderFinished(order, nowMs)
    )
    .reduce(
      (max, order) =>
        Math.max(max, Number(order.min_allowed_work_order_pp) || 0),
      0
    );
}

/** Boosted PP the building really works with: base PP above the cap is lost. */
export function effectiveBuildingPp(
  boostedPp: number,
  check: Pick<BuildingBasePpCheck, "basePp" | "cap">
): number {
  if (check.basePp <= 0 || check.cap <= 0) return 0;
  return boostedPp * Math.min(1, check.cap / check.basePp);
}

/**
 * The building's PP/h after a staged change: SPL's current `work_order_pp`
 * scaled by how the effective PP changes (so SPL's own extras stay in).
 */
export function projectWorkOrderPp(
  currentWorkOrderPp: number,
  currentEffective: number,
  nextEffective: number
): number {
  if (currentEffective <= 0) return nextEffective;
  return (currentWorkOrderPp * nextEffective) / currentEffective;
}

/** Short label of what a card can do on a building, for pickers. */
export function foremanCapLabel(card: ForemanCandidate): string | null {
  const cap = foremanBasePpCap(card);
  return cap > 0 ? `Foreman · cap ${Math.round(cap).toLocaleString()}` : null;
}

export interface BuildingStakeCheckInput {
  player: string;
  /** Staged workers (and other staked cards). */
  cards: (StakeOwnerLike & { name: string })[];
  hasRuni: boolean;
  /** 0 when no other player's order is queued. */
  minAllowedPp: number;
  currentPp: number | null;
  nextPp: number | null;
  /** Extra DEC the plot must stake after the change (≥ 0). */
  extraDecNeeded: number;
  /** The player's liquid DEC; null while unknown. */
  decBalance: number | null;
}

/** Why SPL would refuse the staged change on a building plot (empty = fine). */
export function buildingStakeIssues(input: BuildingStakeCheckInput): string[] {
  const issues: string[] = [];
  const borrowed = input.cards.filter((card) =>
    isBorrowedCard(card, input.player)
  );
  if (borrowed.length > 0) {
    issues.push(
      `Delegated and rented cards can't be used on a building plot: remove ${borrowed
        .map((card) => card.name)
        .join(", ")}.`
    );
  }
  if (input.hasRuni) {
    issues.push("Runi can't be used on buildings: remove the Runi.");
  }
  if (
    input.minAllowedPp > 0 &&
    input.currentPp !== null &&
    input.nextPp !== null &&
    input.nextPp < input.currentPp &&
    input.nextPp < input.minAllowedPp
  ) {
    issues.push(
      `Other players have work orders queued here: production must stay above ${Math.ceil(
        input.minAllowedPp
      ).toLocaleString()} PP (this change gives about ${Math.floor(
        input.nextPp
      ).toLocaleString()} PP).`
    );
  }
  if (
    input.extraDecNeeded > 0 &&
    input.decBalance !== null &&
    input.decBalance < input.extraDecNeeded
  ) {
    issues.push(
      `This change raises the plot's DEC staking requirement by about ${Math.ceil(
        input.extraDecNeeded
      ).toLocaleString()} DEC; you have ${Math.floor(
        input.decBalance
      ).toLocaleString()} DEC.`
    );
  }
  return issues;
}
