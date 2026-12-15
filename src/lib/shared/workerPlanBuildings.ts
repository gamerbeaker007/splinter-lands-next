import { isOrderFinished } from "@/lib/shared/buildings/work-order-estimate";
import { buildingRulesApply } from "@/lib/shared/buildings/building-staking-rules";
import type { WorkerEligiblePlot } from "@/types/landManager";

/**
 * Which building plots the Find Workers flows (rent, buy) may fill, and how
 * much base PP each can still use. SPL's building rules
 * (`building-staking-rules.ts`, `foreman.ts`):
 * - A building only uses base PP up to the lower of its level cap and its
 *   foreman's cap (`total_base_pp_cap` on the deed); without a foreman it
 *   produces nothing. Workers above the cap are paid for and wasted.
 * - Rented (borrowed) cards can't be staked on a rentable building, nor on
 *   one with other players' unfinished work orders, and a rented Land
 *   foreman can't be staked on any building.
 * - Only buildings that already have a foreman get workers, so the flows
 *   (rent and buy) add ordinary workers only: a foreman would take a slot
 *   for a cap the building already has.
 * Pure: the caller reads the building plots (rentals only) and passes them in.
 */

/** What a building plot's read says (`/land/buildings/plot/:id`). */
export interface BuildingPlotState {
  isRentable: boolean;
  /** Every order in the queue, whoever placed it. */
  workOrders: { player: string; start_date: string; end_date: string }[];
}

export interface BuildingPlotLimit {
  /** Base PP the building can still use (cap − staked base PP). */
  basePpRoom: number;
  /**
   * No foremen: the building has one already, and SPL refuses rented ones
   * on buildings. Always true for now (both flows).
   */
  noForemen: boolean;
}

export interface BuildingPlotSelection {
  plots: WorkerEligiblePlot[];
  /** deed_uid → limits; only building plots are in it. */
  limits: Map<string, BuildingPlotLimit>;
  warnings: string[];
}

/** A finished, active building (not under construction or switching back). */
function isWorkingBuilding(plot: WorkerEligiblePlot): boolean {
  const building = plot.buildingDetail;
  return (
    !!building?.building_type &&
    !building.is_construction &&
    building.is_building_active !== false
  );
}

/** Base PP the building can still use; ≤ 0 when it is at its cap or has no foreman. */
export function buildingBasePpRoom(plot: WorkerEligiblePlot): number {
  const staking = plot.stakingDetail;
  const cap = Math.min(
    staking?.total_base_pp_cap ?? 0,
    staking?.foreman_base_pp_cap ?? 0
  );
  return cap - (staking?.total_base_pp ?? 0);
}

/** Other players' orders the building hasn't finished yet. */
export function hasOtherPlayersOrders(
  state: BuildingPlotState,
  owner: string,
  nowMs: number
): boolean {
  return state.workOrders.some(
    (order) =>
      order.player.toLowerCase() !== owner.toLowerCase() &&
      !isOrderFinished(order, nowMs)
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Keeps the plots the flow may fill. Building plots are dropped unless
 * `includeBuildings`; then only working buildings with base PP room stay
 * and, for rentals (`buildingStates` given), only those SPL lets rented
 * cards on. A building whose read is missing is skipped for rentals.
 */
export function selectWorkerPlots(
  eligible: WorkerEligiblePlot[],
  options: {
    includeBuildings: boolean;
    player: string;
    nowMs: number;
    /** Rentals only: plot_id → the building's state; null when unreadable. */
    buildingStates?: Record<number, BuildingPlotState | null>;
  }
): BuildingPlotSelection {
  const plots: WorkerEligiblePlot[] = [];
  const limits = new Map<string, BuildingPlotLimit>();
  const skipped = {
    excluded: 0,
    notWorking: 0,
    noRoom: 0,
    rentable: 0,
    othersOrders: 0,
    unreadable: 0,
  };
  const rental = options.buildingStates !== undefined;

  for (const plot of eligible) {
    if (!buildingRulesApply(plot)) {
      plots.push(plot);
      continue;
    }
    if (!options.includeBuildings) {
      skipped.excluded++;
      continue;
    }
    if (!isWorkingBuilding(plot)) {
      skipped.notWorking++;
      continue;
    }
    const basePpRoom = buildingBasePpRoom(plot);
    if (basePpRoom <= 0) {
      skipped.noRoom++;
      continue;
    }
    if (rental) {
      const state = options.buildingStates?.[plot.plot_id];
      if (!state) {
        skipped.unreadable++;
        continue;
      }
      if (state.isRentable) {
        skipped.rentable++;
        continue;
      }
      if (hasOtherPlayersOrders(state, options.player, options.nowMs)) {
        skipped.othersOrders++;
        continue;
      }
    }
    plots.push(plot);
    limits.set(plot.deed_uid, { basePpRoom, noForemen: true });
  }

  const warnings: string[] = [];
  if (skipped.excluded > 0) {
    warnings.push(
      `${plural(skipped.excluded, "building plot")} skipped: Include buildings is off.`
    );
  }
  if (skipped.notWorking > 0) {
    warnings.push(
      `${plural(skipped.notWorking, "building")} skipped: under construction or inactive.`
    );
  }
  if (skipped.noRoom > 0) {
    warnings.push(
      `${plural(skipped.noRoom, "building")} skipped: at the base PP cap of its level or foreman (or no foreman).`
    );
  }
  if (skipped.rentable > 0) {
    warnings.push(
      `${plural(skipped.rentable, "building")} skipped: rented cards can't be staked on a building that is for rent.`
    );
  }
  if (skipped.othersOrders > 0) {
    warnings.push(
      `${plural(skipped.othersOrders, "building")} skipped: rented cards can't be staked while other players' work orders are queued.`
    );
  }
  if (skipped.unreadable > 0) {
    warnings.push(
      `${plural(skipped.unreadable, "building")} skipped: could not read whether it is for rent.`
    );
  }
  return { plots, limits, warnings };
}
