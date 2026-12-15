"use server";

import {
  fetchDeedUid,
  fetchStakedAssets,
} from "@/lib/backend/api/spl/spl-land-api";
import type { DeedWithStakedAssets } from "@/types/deed";

/**
 * Get plot detail by ID.
 */
export async function getPlotById(id: number): Promise<DeedWithStakedAssets> {
  if (!Number.isFinite(id)) {
    throw new Error("Invalid 'id' parameter");
  }

  const deed = await fetchDeedUid(id);
  const stakedAssets = await fetchStakedAssets(deed.deed_uid);
  return { ...deed, stakedAssets };
}
