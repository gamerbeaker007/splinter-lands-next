import {
  type BuildingBasePpCheck,
  foremanBasePpCap,
  isForeman,
  type ForemanCandidate,
} from "@/lib/shared/buildings/foreman";
import { isOrderFinished } from "@/lib/shared/buildings/work-order-estimate";
import { formatInt } from "@/lib/formatters";

/**
 * SPL's rules for staking on a building plot (from the SPL developers), so a
 * staking change SPL would refuse is caught before it is signed:
 * - Delegated and rented Land foremen can't be used once building rules
 *   apply: the plot has or is constructing a building, or is switching back
 *   to a worksite. Other borrowed cards are allowed only on non-rentable
 *   buildings without unfinished work orders from other players.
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

export function isBuildingUnderConstruction(deed: {
  buildingDetail: { is_construction?: boolean | null } | null;
  worksiteDetail: { is_construction?: boolean | null } | null;
}): boolean {
  return (
    deed.buildingDetail?.is_construction === true ||
    deed.worksiteDetail?.is_construction === true
  );
}

/**
 * When a building's construction ends (ms): from the construction read
 * (`/land/buildings/plot/:id?construction=1`), else the deed's construction
 * project. Null when unknown. Past it the building waits to be activated.
 */
export function buildingConstructionEndMs(
  deed: {
    worksiteDetail: {
      is_construction?: boolean | null;
      projected_end?: string | Date | null;
    } | null;
  },
  construction: { projected_end: string | null } | null
): number | null {
  const projectedEnd =
    construction?.projected_end ??
    (deed.worksiteDetail?.is_construction
      ? deed.worksiteDetail.projected_end
      : null);
  const ms = projectedEnd ? new Date(projectedEnd).getTime() : null;
  return ms !== null && Number.isFinite(ms) ? ms : null;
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
  return cap > 0 ? `Foreman · cap ${formatInt(Math.round(cap))}` : null;
}

export interface BuildingStakeCheckInput {
  player: string;
  /** Staged workers (and other staked cards). */
  cards: (StakeOwnerLike & ForemanCandidate)[];
  /** SPL's plot/building transition rules apply to this plot. */
  buildingRulesApply: boolean;
  /** The current building accepts other players' work orders. */
  isRentable: boolean;
  /** At least one unfinished work order from another player is queued. */
  hasOtherPlayersOrders: boolean;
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

export interface BorrowedCardRestrictions {
  buildingRulesApply: boolean;
  isRentable: boolean;
  hasOtherPlayersOrders: boolean;
}

/** Why a borrowed card cannot be staked in the current plot/building state. */
export function borrowedCardRestriction(
  card: StakeOwnerLike & ForemanCandidate,
  player: string,
  restrictions: BorrowedCardRestrictions
): string | null {
  if (!isBorrowedCard(card, player)) return null;
  if (restrictions.buildingRulesApply && isForeman(card)) {
    return "Delegated and rented Land foremen can't be used when building rules apply.";
  }
  if (restrictions.isRentable) {
    return "Delegated and rented cards can't be used on a rentable building.";
  }
  if (restrictions.hasOtherPlayersOrders) {
    return "Delegated and rented cards can't be used while other players have work orders queued.";
  }
  return null;
}

/** Why SPL would refuse the staged change on a building plot (empty = fine). */
export function buildingStakeIssues(input: BuildingStakeCheckInput): string[] {
  const issues: string[] = [];
  const landForemen = input.cards.filter(
    (card) =>
      isBorrowedCard(card, input.player) &&
      isForeman(card) &&
      input.buildingRulesApply
  );
  if (landForemen.length > 0) {
    issues.push(
      `Delegated and rented Land foremen can't be used when building rules apply: remove ${landForemen
        .map((card) => card.name)
        .join(", ")} and try again.`
    );
  }
  const borrowedOnRestrictedBuilding = input.cards.filter(
    (card) =>
      isBorrowedCard(card, input.player) &&
      (input.isRentable || input.hasOtherPlayersOrders)
  );
  if (borrowedOnRestrictedBuilding.length > 0) {
    const reason = input.isRentable
      ? "a rentable building"
      : "a building with other players' work orders queued";
    issues.push(
      `Delegated and rented cards can't be used on ${reason}: remove ${borrowedOnRestrictedBuilding
        .map((card) => card.name)
        .join(", ")} and try again.`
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
      `Other players have work orders queued here: production must stay above ${formatInt(
        Math.ceil(input.minAllowedPp)
      )} PP (this change gives about ${formatInt(Math.floor(input.nextPp))} PP).`
    );
  }
  if (
    input.extraDecNeeded > 0 &&
    input.decBalance !== null &&
    input.decBalance < input.extraDecNeeded
  ) {
    issues.push(
      `This change raises the plot's DEC staking requirement by about ${formatInt(
        Math.ceil(input.extraDecNeeded)
      )} DEC; you have ${formatInt(Math.floor(input.decBalance))} DEC.`
    );
  }
  return issues;
}
