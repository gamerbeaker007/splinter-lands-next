"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { useSplSession } from "@/hooks/useSplSession";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import { getProductionOverview } from "@/lib/frontend/land-data";
import type { SplProductionOverviewRegion } from "@/types/spl/landManager";

const NO_REGIONS: SplProductionOverviewRegion[] = [];

export interface ProductionOverviewState {
  regions: SplProductionOverviewRegion[];
  totalDecStaked: number;
  /** True until the first result for the current refresh has arrived. */
  loading: boolean;
  error: string | null;
}

/**
 * The player's production overview for display, shared by every Land Manager
 * panel through the 10 min browser memo (`getProductionOverview`): the first
 * caller (the alerts provider, mounted by the shell) starts the read and later
 * ones wait on the same request. The context's `refreshKey` re-reads it after
 * Refresh and broadcasts (`triggerRefresh` drops the memo first).
 *
 * Its region rows are also fine as the region list of a plan (amounts come
 * from live region reads); a plan that uses the overview's own numbers (the
 * DEC power plan) calls `getProductionOverview({ fresh: true })` instead.
 */
export function useProductionOverview(enabled = true): ProductionOverviewState {
  const { auth, refreshKey } = useLandManagerContext();
  const session = useSplSession();
  const key =
    enabled && auth.authenticated && session
      ? `production-overview|${session.username}|${refreshKey}`
      : null;
  const { data, loading, error } = useAsyncData(
    key,
    async () => {
      const overview = await getProductionOverview();
      if (overview.error) throw new Error(overview.error);
      return overview;
    },
    { errorMessage: "Failed to load production overview" }
  );
  return {
    regions: data?.regions ?? NO_REGIONS,
    totalDecStaked: data?.totalDecStaked ?? 0,
    loading,
    error,
  };
}
