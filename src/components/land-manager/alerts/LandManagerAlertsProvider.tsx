"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { useBuildingAlerts } from "@/hooks/useBuildingAlerts";
import { useLandManagerRegionData } from "@/hooks/useLandManagerRegionData";
import { usePoolBufferAlerts } from "@/hooks/usePoolBufferAlerts";
import { useWorksiteAlerts } from "@/hooks/useWorksiteAlerts";
import { invalidatePlayerBrowserCaches } from "@/lib/frontend/browser-cache";
import { getProductionOverview } from "@/lib/frontend/land-data";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import {
  loadPlayerAlerts,
  loadPlayerDeedAlerts,
} from "@/lib/frontend/player-data";
import {
  AlertSeverity,
  buildLandManagerAlerts,
  countAlertsBySeverity,
  LandManagerAlert,
  LandManagerAlertsInput,
} from "@/lib/frontend/landManagerAlerts";
import { createContext, ReactNode, useContext, useMemo } from "react";
import { usePathname } from "next/navigation";

interface LandManagerAlertsContextType {
  /** True while any alert source is still loading. */
  loading: boolean;
  /** Raw inputs, for the detail views on the Alerts page. */
  input: LandManagerAlertsInput;
  alerts: LandManagerAlert[];
  counts: Record<AlertSeverity, number>;
  /** Failures to load alert data, separate from game alerts. */
  loadErrors: string[];
}

const LandManagerAlertsContext = createContext<
  LandManagerAlertsContextType | undefined
>(undefined);

/**
 * Loads every alert source once for the whole Land Manager, so the Alerts tab
 * can show its counts on every page and the Alerts page opens without a new
 * round of fetches.
 */
export function LandManagerAlertsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { auth, config, productionRegions, refreshKey } =
    useLandManagerContext();
  const username = auth.username ?? "";
  const pathname = usePathname();
  const isHarvestPage = pathname?.startsWith("/land-manager/harvest") ?? false;
  const needsRegionData =
    isHarvestPage ||
    pathname?.startsWith("/land-manager/alerts") ||
    pathname?.startsWith("/land-manager/production");
  const {
    data: localProductionOverview,
    loading: productionOverviewLoading,
    error: productionOverviewLoadError,
  } = useAsyncData(
    needsRegionData && !isHarvestPage
      ? `alerts-production-overview:${username}`
      : null,
    () => getProductionOverview()
  );
  const alertRegions = isHarvestPage
    ? productionRegions
    : (localProductionOverview?.regions ?? []);
  const productionOverviewError =
    localProductionOverview?.error ?? productionOverviewLoadError;

  // The buffer only matters to a player who actually withdraws from the pools:
  // its whole purpose is to keep matured liquidity available to the `pool`
  // make-harvestable strategy. Someone who only deposits has nothing to act on.
  const poolStrategyEnabled =
    config.make_harvestable_strategies.includes("pool");
  const {
    rows: poolBufferRows,
    loading: poolLoading,
    error: poolError,
  } = usePoolBufferAlerts(
    alertRegions,
    config.enabled_regions,
    poolStrategyEnabled,
    refreshKey
  );
  const regionData = useLandManagerRegionData(refreshKey, {
    enabled: needsRegionData,
    regions:
      refreshKey === 0 &&
      (isHarvestPage || localProductionOverview !== undefined)
        ? alertRegions
        : undefined,
  });
  // The hook returns a fresh object each render; pin it to its parts so the
  // alert list below is only rebuilt when the data actually changes.
  const {
    loading: worksiteLoading,
    error: worksiteLoadError,
    feedPlan,
    fixTargets,
    undeveloped,
    hasPending,
  } = useWorksiteAlerts(refreshKey);
  const worksiteAlerts = useMemo(
    () => ({
      loading: worksiteLoading,
      feedPlan,
      fixTargets,
      undeveloped,
      hasPending,
    }),
    [worksiteLoading, feedPlan, fixTargets, undeveloped, hasPending]
  );

  const {
    loading: buildingLoading,
    error: buildingLoadError,
    awaitingActivation,
    claimableOrders,
    hasPending: buildingHasPending,
  } = useBuildingAlerts(refreshKey);
  const buildingAlerts = useMemo(
    () => ({
      loading: buildingLoading,
      awaitingActivation,
      claimableOrders,
      hasPending: buildingHasPending,
    }),
    [buildingLoading, awaitingActivation, claimableOrders, buildingHasPending]
  );

  // After an action broadcasts (refreshKey > 0) drop the tab's memoized SPL
  // reads for the player, the same way the player dashboard's Refresh button
  // does. The card alerts load runs first (effects run in order), so the deed
  // alerts load below shares its fresh deed read.
  const playerKey = username ? `${username}\u0000${refreshKey}` : null;
  const force = refreshKey > 0;
  const playerAlerts = useAsyncData(
    playerKey,
    () => {
      if (force) invalidatePlayerBrowserCaches(username);
      return loadPlayerAlerts(username);
    },
    { errorMessage: "Failed to load player alerts" }
  );
  const deedAlerts = useAsyncData(
    playerKey,
    () => loadPlayerDeedAlerts(username),
    { errorMessage: "Failed to load deed alerts" }
  );

  const input: LandManagerAlertsInput = useMemo(
    () => ({
      poolBufferRows,
      eligibility: regionData.eligibility,
      stakedDEC: regionData.stakedDEC,
      totalRequired: regionData.totalRequired,
      worksiteAlerts,
      buildingAlerts,
      playerAlerts: playerAlerts.error ? null : (playerAlerts.data ?? null),
      deedAlerts: deedAlerts.error ? null : (deedAlerts.data ?? null),
    }),
    [
      poolBufferRows,
      regionData.eligibility,
      regionData.stakedDEC,
      regionData.totalRequired,
      worksiteAlerts,
      buildingAlerts,
      playerAlerts.data,
      playerAlerts.error,
      deedAlerts.data,
      deedAlerts.error,
    ]
  );

  const value = useMemo(() => {
    const alerts = buildLandManagerAlerts(input);
    return {
      loading:
        poolLoading ||
        productionOverviewLoading ||
        regionData.loading ||
        worksiteLoading ||
        buildingLoading ||
        playerAlerts.loading ||
        deedAlerts.loading,
      input,
      alerts,
      counts: countAlertsBySeverity(alerts),
      loadErrors: [
        ...new Set(
          [
            playerAlerts.error,
            deedAlerts.error,
            worksiteLoadError,
            poolError,
            productionOverviewError,
            regionData.error,
            buildingLoadError,
          ].filter((error): error is string => error !== null)
        ),
      ],
    };
  }, [
    input,
    poolLoading,
    productionOverviewLoading,
    regionData.loading,
    worksiteLoading,
    buildingLoading,
    playerAlerts.loading,
    playerAlerts.error,
    deedAlerts.loading,
    deedAlerts.error,
    worksiteLoadError,
    poolError,
    productionOverviewError,
    regionData.error,
    buildingLoadError,
  ]);

  return (
    <LandManagerAlertsContext.Provider value={value}>
      {children}
    </LandManagerAlertsContext.Provider>
  );
}

export function useLandManagerAlerts(): LandManagerAlertsContextType {
  const ctx = useContext(LandManagerAlertsContext);
  if (!ctx) {
    throw new Error(
      "useLandManagerAlerts must be used within LandManagerAlertsProvider"
    );
  }
  return ctx;
}
