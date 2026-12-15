"use client";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  getRegionStakedDEC,
  getWorkerEligibility,
} from "@/lib/frontend/land-production-data";
import {
  RegionDECInfo,
  sumRegionalOverStake,
  sumRegionalShortfall,
} from "@/lib/shared/decPower";
import { WorkerEligibilityResult } from "@/types/landManager";

interface LandRegionData {
  eligibility: WorkerEligibilityResult | null;
  /** Per-region DEC rows for all owned regions. */
  stakedDEC: RegionDECInfo[];
  /** Sum of required DEC across ALL of the player's regions. */
  totalRequired: number;
  /**
   * DEC to stake: sum of per-region shortfalls. DEC is staked per region, so
   * over-stake elsewhere never offsets it.
   */
  regionalShortfall: number;
  /** DEC that can be unstaked: sum of per-region over-stake. */
  regionalOverStake: number;
  loading: boolean;
}

const NO_REGIONS: RegionDECInfo[] = [];

export function useLandManagerRegionData(
  refreshKey: number = 0
): LandRegionData {
  const { data, loading } = useAsyncData(
    `land-region-data|${refreshKey}`,
    async () => {
      const [eligibility, staked] = await Promise.all([
        getWorkerEligibility(),
        getRegionStakedDEC(),
      ]);
      return { eligibility, staked };
    },
    { errorMessage: "Failed to load region data" }
  );
  const eligibility = data?.eligibility ?? null;
  const stakedDEC = data?.staked.regions ?? NO_REGIONS;
  const totalRequired = data?.staked.totalRequired ?? 0;

  const regionalShortfall = sumRegionalShortfall(stakedDEC);
  const regionalOverStake = sumRegionalOverStake(stakedDEC);

  return {
    eligibility,
    stakedDEC,
    totalRequired,
    regionalShortfall,
    regionalOverStake,
    loading,
  };
}
