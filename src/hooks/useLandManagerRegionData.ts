"use client";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useProductionOverview } from "@/hooks/useProductionOverview";
import { getWorkerEligibility } from "@/lib/frontend/land-production-data";
import {
  RegionDECInfo,
  regionStakedDecFrom,
  sumRegionalOverStake,
  sumRegionalShortfall,
} from "@/lib/shared/decPower";
import { WorkerEligibilityResult } from "@/types/landManager";
import { useMemo } from "react";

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
  error: string | null;
}

const NO_REGIONS: RegionDECInfo[] = [];

/**
 * Worker eligibility plus the per-region DEC rows, the latter from the shared
 * production overview (`useProductionOverview`) — for display only; the DEC
 * power plan reads its own live copy.
 */
export function useLandManagerRegionData(
  refreshKey: number = 0,
  { enabled = true }: { enabled?: boolean } = {}
): LandRegionData {
  const overview = useProductionOverview(enabled);
  const {
    data: eligibilityData,
    loading: eligibilityLoading,
    error: eligibilityError,
  } = useAsyncData(
    enabled ? `worker-eligibility|${refreshKey}` : null,
    () => getWorkerEligibility(),
    { errorMessage: "Failed to load region data" }
  );
  const staked = useMemo(
    () => regionStakedDecFrom(overview.regions),
    [overview.regions]
  );

  const error = overview.error ?? eligibilityError;
  const eligibility = eligibilityError ? null : (eligibilityData ?? null);
  const stakedDEC = overview.error ? NO_REGIONS : staked.regions;
  const totalRequired = overview.error ? 0 : staked.totalRequired;

  return {
    eligibility,
    stakedDEC,
    totalRequired,
    regionalShortfall: sumRegionalShortfall(stakedDEC),
    regionalOverStake: sumRegionalOverStake(stakedDEC),
    loading: overview.loading || eligibilityLoading,
    error,
  };
}
