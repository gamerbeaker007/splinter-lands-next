"use client";

import { createBrowserCache } from "@/lib/frontend/browser-cache";
import { loadPlayerDeedCollection } from "@/lib/frontend/player-deeds";
import { splBrowser } from "@/lib/frontend/spl-browser-api";
import { getSplSession } from "@/lib/frontend/splSession";
import { ownedLandManagerRegionsFrom } from "@/lib/shared/regions/ownedDeedRegions";
import {
  regionOptionsFromDeeds,
  type RegionOption,
} from "@/lib/shared/regions/regionOptions";
import type { LandManagerOwnedRegion } from "@/types/landManager";

const OWNED_REGIONS_TTL_MS = 60_000;
const ownedRegionsCache =
  createBrowserCache<LandManagerOwnedRegion[]>(OWNED_REGIONS_TTL_MS);

/** Region picker data from the lightweight owned-deeds summary. */
export async function getOwnedLandManagerRegions(): Promise<
  LandManagerOwnedRegion[]
> {
  const session = getSplSession();
  if (!session) throw new Error("Not authenticated");

  return ownedRegionsCache(
    `${session.username}:owned-land-regions|`,
    async () => {
      const [owned, resources] = await Promise.all([
        splBrowser.fetchOwnedDeedRegions(session.username),
        splBrowser.fetchOwnedResource(session.username),
      ]);

      const metadata = new Map<string, RegionOption>();
      for (const resource of resources) {
        if (!metadata.has(resource.region_uid)) {
          metadata.set(resource.region_uid, {
            uid: resource.region_uid,
            number: resource.region_number,
            name: resource.region_name,
          });
        }
      }

      const missingMetadata = owned.some((region) => !metadata.has(region.uid));
      if (missingMetadata) {
        const { deeds } = await loadPlayerDeedCollection(session.username);
        for (const region of regionOptionsFromDeeds(deeds)) {
          if (!metadata.has(region.uid)) metadata.set(region.uid, region);
        }
      }

      return ownedLandManagerRegionsFrom(owned, [...metadata.values()]);
    }
  );
}
