"use client";

import { loadPlayerRegionRaw } from "@/lib/frontend/player-data";
import { SplDeedsResponse } from "@/types/spl/deeds";

import { useAsyncData } from "./useAsyncData";

export function usePlayerDeeds(playerName: string | null) {
  const { data, loading, error } = useAsyncData<SplDeedsResponse>(
    playerName,
    () => loadPlayerRegionRaw(playerName as string),
    { errorMessage: "Failed to load deeds" }
  );

  return { deeds: data, loading, error };
}
