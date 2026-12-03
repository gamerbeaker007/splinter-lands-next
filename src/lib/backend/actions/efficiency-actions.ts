"use server";

import { getCachedRegionDataSSR } from "@/lib/backend/api/internal/deed-data";
import { getPlayerProductionData } from "@/lib/backend/api/internal/player-production-data";
import {
  calculateLCERatio,
  calculateLDERatio,
  calculateLPERatio,
} from "@/lib/backend/helpers/productionUtils";
import { PlayerProductionSummaryEnriched } from "@/types/PlayerProductionSummaryEnriched";
import { DeedComplete } from "@/types/deed";
import { buildingDecStaked } from "@/lib/shared/deedEnrichment";

type StakeInfo = {
  totalDecStakeNeeded: number;
  totalDecStakeInUse: number;
  totalDecStaked: number;
  totalBasePPInclEfficiency: number;
};

function aggregateStakingInfo(
  regionData: DeedComplete[]
): Map<string, StakeInfo> {
  const stakeMap = new Map<string, StakeInfo>();
  const seenPairs = new Set<string>();

  for (const deed of regionData) {
    const player = deed.player!;
    const regionUid = deed.region_uid!;
    const key = `${regionUid}-${player}`;

    const buildingStake = buildingDecStaked(deed);
    const totalDecStakeNeeded =
      (deed.stakingDetail?.total_dec_stake_needed ?? 0) + buildingStake;
    const totalDecStakeInUse =
      (deed.stakingDetail?.total_dec_stake_in_use ?? 0) + buildingStake;
    const totalBasePPInclEfficiency =
      (deed.stakingDetail?.total_base_pp_after_cap ?? 0) *
      (deed.worksiteDetail?.site_efficiency ?? 0);

    //staked DEC is based on region only add it one per region-player combination
    const totalDecStaked =
      buildingStake +
      (!seenPairs.has(key) ? (deed.stakingDetail?.total_dec_staked ?? 0) : 0);
    if (deed.stakingDetail) seenPairs.add(key);

    const current = stakeMap.get(player) || {
      totalDecStakeNeeded: 0,
      totalDecStakeInUse: 0,
      totalDecStaked: 0,
      totalBasePPInclEfficiency: 0,
    };
    stakeMap.set(player, {
      totalDecStakeNeeded: current.totalDecStakeNeeded + totalDecStakeNeeded,
      totalDecStakeInUse: current.totalDecStakeInUse + totalDecStakeInUse,
      totalDecStaked: current.totalDecStaked + totalDecStaked,
      totalBasePPInclEfficiency:
        current.totalBasePPInclEfficiency + totalBasePPInclEfficiency,
    });
  }

  return stakeMap;
}

function applyStakingDataToPlayers(
  players: PlayerProductionSummaryEnriched[],
  stakeMap: Map<string, StakeInfo>
) {
  for (const player of players) {
    const stakeData = stakeMap.get(player.player) || {
      totalDecStakeNeeded: 0,
      totalDecStakeInUse: 0,
      totalDecStaked: 0,
      totalBasePPInclEfficiency: 0,
    };
    player.total_dec_stake_needed = stakeData.totalDecStakeNeeded;
    player.total_dec_stake_in_use = stakeData.totalDecStakeInUse;
    player.total_dec_staked = stakeData.totalDecStaked;
    player.total_land_base_pp_incl_efficiency =
      stakeData.totalBasePPInclEfficiency;
  }
}

type RankValueField =
  | "LCE_ratio_base"
  | "LCE_ratio_boosted"
  | "LPE_ratio"
  | "LDE_ratio"
  | "total_dec"
  | "total_dec_staked"
  | "count"
  | "total_harvest_pp"
  | "total_base_pp_after_cap"
  | "total_land_score";
type RankField =
  | "LCE_base_rank"
  | "LCE_boosted_rank"
  | "LPE_rank"
  | "LDE_rank"
  | "total_dec_rank"
  | "total_dec_staked_rank"
  | "count_rank"
  | "total_harvest_pp_rank"
  | "total_base_pp_rank"
  | "total_land_rank";

function assignRank(
  players: PlayerProductionSummaryEnriched[],
  field: RankValueField,
  rankField: RankField
): void {
  const sorted = [...players]
    .filter((p) => typeof p[field] === "number" && Number.isFinite(p[field]))
    .sort((a, b) => (b[field] as number) - (a[field] as number));

  const rankMap: Partial<Record<string, number>> = {};
  let rank = 1;

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    const prev = sorted[i - 1];
    if (i > 0 && current[field] !== prev[field]) {
      rank = i + 1;
    }
    rankMap[current.player] = rank;
  }

  for (const player of players) {
    player[rankField] = rankMap[player.player];
  }
}

function normalizeRatio(
  players: PlayerProductionSummaryEnriched[],
  field: "LDE_ratio" | "LCE_ratio_base" | "LCE_ratio_boosted" | "LPE_ratio",
  targetField:
    "LDE_score" | "LCE_base_score" | "LCE_boosted_score" | "LPE_score",
  scale = 1000
) {
  const values = players
    .map((p) => p[field])
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const min = Math.min(...values);
  const max = Math.max(...values);

  for (const player of players) {
    const raw = player[field];
    player[targetField] =
      typeof raw === "number" && Number.isFinite(raw)
        ? max === min
          ? 0
          : ((raw - min) / (max - min)) * scale
        : undefined;
  }
}

function calculateRatios(players: PlayerProductionSummaryEnriched[]) {
  // --- Ratios
  for (const player of players) {
    if (player.total_dec === null || !Number.isFinite(player.total_dec))
      continue;
    player.LDE_ratio = calculateLDERatio(
      player.total_dec,
      player.total_dec_stake_in_use ?? 0
    );
    player.LCE_ratio_base = calculateLCERatio(
      player.total_dec,
      player.total_base_pp_after_cap ?? 0
    );
    player.LCE_ratio_boosted = calculateLCERatio(
      player.total_dec,
      player.total_harvest_pp ?? 0
    );
    player.LPE_ratio = calculateLPERatio(player.total_dec, player.count);
  }
}

function calculateRanks(players: PlayerProductionSummaryEnriched[]) {
  // --- Ranks
  assignRank(players, "LCE_ratio_base", "LCE_base_rank");
  assignRank(players, "LCE_ratio_boosted", "LCE_boosted_rank");
  assignRank(players, "LPE_ratio", "LPE_rank");
  assignRank(players, "LDE_ratio", "LDE_rank");
  assignRank(players, "total_dec", "total_dec_rank");
  assignRank(players, "total_dec_staked", "total_dec_staked_rank");
  assignRank(players, "count", "count_rank");
  assignRank(players, "total_harvest_pp", "total_harvest_pp_rank");
  assignRank(players, "total_base_pp_after_cap", "total_base_pp_rank");
  assignRank(players, "total_land_score", "total_land_rank");
}

function normalizeRatios(players: PlayerProductionSummaryEnriched[]) {
  normalizeRatio(players, "LDE_ratio", "LDE_score", 100);
  normalizeRatio(players, "LCE_ratio_base", "LCE_base_score", 100);
  normalizeRatio(players, "LCE_ratio_boosted", "LCE_boosted_score", 100);
  normalizeRatio(players, "LPE_ratio", "LPE_score", 100);
}

function calculateTotalLandScore(players: PlayerProductionSummaryEnriched[]) {
  for (const player of players) {
    if (
      player.LDE_score === undefined ||
      player.LPE_score === undefined ||
      player.LCE_boosted_score === undefined
    ) {
      player.total_land_score = undefined;
    } else {
      player.total_land_score =
        (player.LDE_score + player.LPE_score + player.LCE_boosted_score) / 3;
    }
  }
}

/**
 * Get player efficiency data.
 */
export async function getPlayerEfficiency(): Promise<
  PlayerProductionSummaryEnriched[]
> {
  const playerSummaryData: PlayerProductionSummaryEnriched[] =
    await getPlayerProductionData();
  const regionData = await getCachedRegionDataSSR();

  const stakeMap = aggregateStakingInfo(regionData);
  applyStakingDataToPlayers(playerSummaryData, stakeMap);
  calculateRatios(playerSummaryData);
  normalizeRatios(playerSummaryData);
  calculateTotalLandScore(playerSummaryData);
  calculateRanks(playerSummaryData);

  return playerSummaryData;
}
