import { formatPlotLabel } from "@/lib/shared/plotLabel";
import {
  affinityOfTerrain,
  buildingDefinitions,
  type AffinityId,
} from "@/lib/shared/buildings/building-data";
import type { MarketProducer } from "@/lib/shared/buildings/upgrade-plan";
import {
  hoursBetweenMs,
  workOrderFoodDiscount,
} from "@/lib/shared/buildings/work-order-estimate";
import type { SplBuildingCandidate } from "@/types/spl/buildingWorkOrders";

/**
 * The Upgrade Calculator's market search: for an item none of the player's
 * buildings can make, pick one of SPL's work order candidates
 * (`/land/buildings/candidate`) and turn it into a plan producer. Pure.
 */

/** `cheapest`: lowest rent, then soonest done. `fastest`: soonest done, then lowest rent. */
export type MarketPreference = "cheapest" | "fastest";

/** Rent the player pays on a candidate: none on their own building. */
export function candidateRent(
  candidate: SplBuildingCandidate,
  player: string
): number {
  return candidate.building_owner === player ? 0 : candidate.rent_percent;
}

const endMs = (candidate: SplBuildingCandidate) => {
  const ms = Date.parse(candidate.expected_end_date);
  return Number.isFinite(ms) ? ms : Infinity;
};

/** Candidates that take an order now (queue not full), best first. */
export function rankMarketCandidates(
  candidates: SplBuildingCandidate[],
  preference: MarketPreference,
  player: string
): SplBuildingCandidate[] {
  const open = candidates.filter(
    (c) =>
      (c.is_rentable || c.building_owner === player) &&
      (c.max_queue_size <= 0 || c.queued_orders < c.max_queue_size)
  );
  const byRent = (a: SplBuildingCandidate, b: SplBuildingCandidate) =>
    candidateRent(a, player) - candidateRent(b, player);
  const byEnd = (a: SplBuildingCandidate, b: SplBuildingCandidate) =>
    endMs(a) - endMs(b);
  return open.sort((a, b) =>
    preference === "cheapest"
      ? byRent(a, b) || byEnd(a, b)
      : byEnd(a, b) || byRent(a, b)
  );
}

const definitionByShorthand = new Map<
  string,
  (typeof buildingDefinitions)[number]
>(buildingDefinitions.map((definition) => [definition.shorthand, definition]));

/**
 * The candidate as a plan producer; null for a building type the calculator
 * doesn't know. `fallbackAffinity` is used when its biome has none.
 */
export function marketProducerOf(
  candidate: SplBuildingCandidate,
  player: string,
  fallbackAffinity: AffinityId,
  nowMs: number
): MarketProducer | null {
  const definition = definitionByShorthand.get(candidate.building_type);
  if (!definition) return null;
  const startMs = Date.parse(candidate.expected_start_date);
  const own = candidate.building_owner === player;
  return {
    key: `market:${candidate.plot_id}`,
    building: definition.id,
    label: `${definition.name} L${candidate.building_level} · ${formatPlotLabel(candidate)} (${own ? "yours" : candidate.building_owner})`,
    level: candidate.building_level,
    affinity: affinityOfTerrain(candidate.biome)?.id ?? fallbackAffinity,
    ppPerHour: candidate.building_work_order_pp,
    ppDiscount: candidate.work_order_pp_discount,
    foodDiscount: workOrderFoodDiscount(candidate),
    rentPercent: candidateRent(candidate, player),
    waitHours: Number.isFinite(startMs) ? hoursBetweenMs(nowMs, startMs) : 0,
  };
}
