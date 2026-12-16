"use client";

import { createBrowserCache } from "@/lib/frontend/browser-cache";
import { splBrowser } from "@/lib/frontend/spl-browser-api";
import type { SplDeedsResponse } from "@/types/spl/deeds";

const inFlight = createBrowserCache<SplDeedsResponse>(0);

/** Share an active collection read; fresh reads never join an older request. */
export function loadPlayerDeedCollection(
  player: string,
  fresh = false
): Promise<SplDeedsResponse> {
  const key = `${player.toLowerCase()}:deed-collection|`;
  if (fresh) inFlight.invalidate(key);
  return inFlight(key, () => splBrowser.fetchRegionDataPlayer(player));
}
