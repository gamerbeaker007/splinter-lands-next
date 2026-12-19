import type { LandManagerOwnedRegion } from "@/types/landManager";
import type { SplOwnedDeedRegion } from "@/types/spl/landManager";
import type { RegionOption } from "./regionOptions";

export function ownedLandManagerRegionsFrom(
  owned: SplOwnedDeedRegion[],
  metadata: RegionOption[]
): LandManagerOwnedRegion[] {
  const byUid = new Map(metadata.map((region) => [region.uid, region]));
  return owned
    .map(({ uid, count }) => {
      const region = byUid.get(uid);
      if (!region || !Number.isSafeInteger(region.number)) {
        throw new Error(`Missing metadata for owned region ${uid}`);
      }
      return {
        region_uid: uid,
        region_number: region.number,
        name: region.name || uid,
        plots_owned: count,
      };
    })
    .sort((a, b) => a.region_number - b.region_number);
}
