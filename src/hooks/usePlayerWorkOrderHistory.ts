"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import {
  getPlayerWorkOrderHistory,
  mergePlayerWorkOrderHistory,
} from "@/lib/frontend/player-work-order-history-data";
import { useEffect, useRef, useState } from "react";

/**
 * Work orders of one player's buildings, or of one plot. Once all buildings
 * were loaded, picking a plot is only a filter and reads nothing. Remount
 * (key) per player.
 */
export function usePlayerWorkOrderHistory(
  player: string,
  plotId: number | null
) {
  const [loadAll, setLoadAll] = useState(plotId === null);
  if (plotId === null && !loadAll) setLoadAll(true);
  const scope = loadAll ? null : plotId;

  const scopeRef = useRef(scope);
  useEffect(() => {
    scopeRef.current = scope;
  });

  const [progress, setProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const { data, loading, error, mutate } = useAsyncData(
    `${player}|${scope ?? "all"}`,
    (signal) =>
      getPlayerWorkOrderHistory(player, scope, false, (done, total) => {
        if (!signal.aborted) setProgress({ done, total });
      }),
    {
      keepPreviousData: false,
      errorMessage: "Failed to load the work orders",
    }
  );

  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  /** Reads the selected plot, or every building, live. */
  const refresh = async () => {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const next = await getPlayerWorkOrderHistory(player, plotId, true);
      // Another scope was opened meanwhile: it loads its own data.
      if (scopeRef.current === scope) {
        mutate(data ? mergePlayerWorkOrderHistory(data, next) : next);
      }
    } catch (err) {
      setRefreshError(
        err instanceof Error ? err.message : "Failed to refresh the work orders"
      );
    } finally {
      setRefreshing(false);
    }
  };

  return {
    data,
    loading,
    progress,
    error: refreshError ?? error,
    refreshing,
    refresh,
  };
}
