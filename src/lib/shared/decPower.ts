import type {
  SplProductionOverviewRegion,
  SplRegionOverviewData,
} from "@/types/spl/landManager";

/**
 * DEC power up/down planning, pure so it runs in the browser on the player's
 * own (JWT) production overview read.
 */

/** "up" = stake (power up), "down" = unstake (power down). */
export type DecPowerDirection = "up" | "down";

export interface RegionDECInfo {
  region_number: number;
  region_uid: string;
  total_plot_count: number;
  dec_stake_needed: number;
  dec_stake_in_use: number;
}

export interface RegionStakedDEC {
  /** Per-region rows for the selected scope, sorted by region number. */
  regions: RegionDECInfo[];
  /** Sum of `dark_energy_required` across ALL of the player's regions. */
  totalRequired: number;
}

export const EMPTY_STAKED_DEC: RegionStakedDEC = {
  regions: [],
  totalRequired: 0,
};

export interface DecPowerRegionPlanItem {
  region_uid: string;
  region_number: number;
  dec_stake_in_use: number;
  dec_stake_needed: number;
  /** DEC to power up (stake) or down (unstake) for this region. */
  amount: number;
}

export interface DecPowerPlan {
  items: DecPowerRegionPlanItem[];
  total_dec: number;
}

/**
 * Per-region DEC rows from the production overview, limited to
 * `regionNumbers` when given (null/undefined = all regions).
 */
/**
 * One region's DEC row from its region overview. Its `darkEnergy` matches the
 * production overview row: `total_dark_energy` is `dark_energy_staked`,
 * `dark_energy_required` is the same (checked live, 2026-12-20).
 */
export function regionDecFromOverview(
  overview: SplRegionOverviewData
): RegionDECInfo {
  return {
    region_number: overview.region_number,
    region_uid: overview.uid,
    total_plot_count: overview.plots.length,
    dec_stake_needed: overview.darkEnergy?.dark_energy_required ?? 0,
    dec_stake_in_use: overview.darkEnergy?.total_dark_energy ?? 0,
  };
}

export function regionStakedDecFrom(
  regions: SplProductionOverviewRegion[],
  regionNumbers?: number[] | null
): RegionStakedDEC {
  const regionSet = Array.isArray(regionNumbers)
    ? new Set(regionNumbers)
    : null;

  const selectedRegions = regions
    .filter((r) => !regionSet || regionSet.has(r.region_number))
    .map((r) => ({
      region_number: r.region_number,
      region_uid: r.region_uid,
      total_plot_count: r.plots_owned,
      dec_stake_needed: r.dark_energy_required,
      dec_stake_in_use: r.dark_energy_staked,
    }))
    .sort((a, b) => a.region_number - b.region_number);

  const totalDECRequired = selectedRegions.reduce(
    (sum, r) => sum + r.dec_stake_needed,
    0
  );

  return {
    regions: selectedRegions,
    totalRequired: totalDECRequired,
  };
}

/**
 * Build the plan of how much DEC to power up/down, and where.
 *
 * DEC is staked per region, so every region is planned on its own gap:
 *   - up   → each region's `needed - in_use` when positive
 *   - down → each region's `in_use - needed` when positive
 *
 * Over-stake in one region never offsets a shortfall in another. Staking rounds up (never under-stake); unstaking rounds down (never
 * unstake below requirements).
 */
export function buildDecPowerPlan(
  direction: DecPowerDirection,
  { regions }: RegionStakedDEC
): DecPowerPlan {
  const round = direction === "up" ? Math.ceil : Math.floor;
  const items: DecPowerRegionPlanItem[] = [];
  let total_dec = 0;
  for (const r of [...regions].sort(
    (a, b) => a.region_number - b.region_number
  )) {
    const regionGap =
      direction === "up"
        ? r.dec_stake_needed - r.dec_stake_in_use
        : r.dec_stake_in_use - r.dec_stake_needed;
    const amount = round(Math.max(0, regionGap));
    if (amount <= 0) continue;
    items.push({
      region_uid: r.region_uid,
      region_number: r.region_number,
      dec_stake_in_use: r.dec_stake_in_use,
      dec_stake_needed: r.dec_stake_needed,
      amount,
    });
    total_dec += amount;
  }

  return { items, total_dec };
}

/** DEC missing across regions: sum of each region's shortfall. */
export function sumRegionalShortfall(regions: RegionDECInfo[]): number {
  return regions.reduce(
    (sum, r) => sum + Math.max(0, r.dec_stake_needed - r.dec_stake_in_use),
    0
  );
}

/** DEC staked beyond need across regions: sum of each region's over-stake. */
export function sumRegionalOverStake(regions: RegionDECInfo[]): number {
  return regions.reduce(
    (sum, r) => sum + Math.max(0, r.dec_stake_in_use - r.dec_stake_needed),
    0
  );
}
