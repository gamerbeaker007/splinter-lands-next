"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { getBuildingAlertsSource } from "@/lib/frontend/land-buildings-data";
import { buildingDefinitions } from "@/lib/shared/buildings/building-data";
import { plotLabelOf } from "@/lib/shared/worksiteEligibility";
import type { DeedComplete } from "@/types/deed";
import { useMemo } from "react";

export interface BuildingPlotAlert {
  deedUid: string;
  plotLabel: string;
  /** Display name of the building ("Mill"), or its shorthand when unknown. */
  buildingName: string;
}

export interface BuildingAlertsData {
  loading: boolean;
  /** Buildings whose construction finished: workers must be fed to activate. */
  awaitingActivation: BuildingPlotAlert[];
  /** The player's finished work orders (any building), waiting to be claimed. */
  claimableOrders: number;
  /** True when at least one item needs the user's attention. */
  hasPending: boolean;
}

const NAME_BY_SHORTHAND = new Map<string, string>(
  buildingDefinitions.map((b) => [b.shorthand, b.name])
);

const NO_DEEDS: DeedComplete[] = [];

function toPlotAlert(deed: DeedComplete): BuildingPlotAlert {
  const shorthand = deed.buildingDetail?.building_type ?? "";
  return {
    deedUid: deed.deed_uid,
    plotLabel: plotLabelOf(deed),
    buildingName: NAME_BY_SHORTHAND.get(shorthand) ?? shorthand,
  };
}

/**
 * Building states that are waiting on the player, for the Alerts panel. The
 * Worksite alerts skip building plots; this covers them. The actions
 * themselves (activate, claim) run on the Buildings page.
 */
export function useBuildingAlerts(
  refreshKey: number = 0
): BuildingAlertsData & { error: string | null } {
  const { data, loading, error } = useAsyncData(
    `building-alerts:${refreshKey}`,
    () => getBuildingAlertsSource()
  );
  const ready = error ? NO_DEEDS : (data?.ready ?? NO_DEEDS);
  const claimableOrders = error ? 0 : (data?.claimableOrders ?? 0);

  const awaitingActivation = useMemo(() => ready.map(toPlotAlert), [ready]);

  return {
    loading,
    error,
    awaitingActivation,
    claimableOrders,
    hasPending: awaitingActivation.length > 0 || claimableOrders > 0,
  };
}
