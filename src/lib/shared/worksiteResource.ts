import { oreSplitMinCase } from "@/lib/shared/oreSplit";
import { DEFAULT_ORDER_RESOURCES, ORE_RESOURCES } from "@/lib/shared/statics";

interface DeedWorksiteLike {
  structure_type?: string | null;
  worksiteDetail: {
    token_symbol?: string | null;
    worksite_type?: string | null;
    is_construction?: boolean | null;
  } | null;
  stakingDetail?: { total_base_pp_after_cap?: number | null } | null;
}

/**
 * An ore mine. SPL still reports its mixed ore under the token IRON; the
 * individual ores only show up on harvest.
 */
export function isOreMine(deed: DeedWorksiteLike): boolean {
  const ws = deed.worksiteDetail;
  const token = ws?.token_symbol;
  return (
    (token === "IRON" || token === "ORE") &&
    (deed.structure_type === "Ore Mine" || ws?.worksite_type === "Ore Mine")
  );
}

/**
 * The resource a deed's worksite produces, as the app accounts it: an ore
 * mine as ORE, everything else by its token (TAX for a Keep/Castle). "" when
 * the plot has no worksite.
 */
export function worksiteResource(deed: DeedWorksiteLike): string {
  if (isOreMine(deed)) return "ORE";
  return deed.worksiteDetail?.token_symbol ?? "";
}

/**
 * How a worksite's hourly output splits into the resources it is harvested as
 * (shares sum to 1): an ore mine into the individual ores, the minimum case at
 * its base PP (like the deed overview and the planner); a construction project
 * has no split. Every other worksite is its own token. Empty without a token.
 */
export function worksiteOutputShares(
  deed: DeedWorksiteLike
): Record<string, number> {
  const token = deed.worksiteDetail?.token_symbol;
  if (!token) return {};
  if (!isOreMine(deed)) return { [token]: 1 };
  if (deed.worksiteDetail?.is_construction) return { IRON: 1 };
  return oreSplitMinCase(deed.stakingDetail?.total_base_pp_after_cap ?? 0);
}

/**
 * The resource a worksite produces for production charts: like
 * {@link worksiteResource}, with a Keep/Castle as the TRIFOIL it mints.
 */
export function worksiteProductionResource(deed: DeedWorksiteLike): string {
  const resource = worksiteResource(deed);
  return resource === "TAX" ? "TRIFOIL" : resource;
}

/**
 * What a worksite's hourly rewards are, as harvested: an ore mine split into
 * the individual ores (see {@link worksiteOutputShares}), a Keep/Castle as its
 * TRIFOIL mint.
 */
export function worksiteRewardShares(
  deed: DeedWorksiteLike
): Record<string, number> {
  if (deed.worksiteDetail?.token_symbol === "TAX") return { TRIFOIL: 1 };
  return worksiteOutputShares(deed);
}

/** Display order: `DEFAULT_ORDER_RESOURCES` with the individual ores after ORE. */
const DISPLAY_ORDER = DEFAULT_ORDER_RESOURCES.flatMap((res) =>
  res === "ORE" ? [res, ...ORE_RESOURCES] : [res]
);
const displayIndex = new Map(DISPLAY_ORDER.map((res, i) => [res, i]));

/** Sorts resources in display order; unknown ones last, in their own order. */
export function compareResources(a: string, b: string): number {
  return (
    (displayIndex.get(a) ?? Number.MAX_SAFE_INTEGER) -
    (displayIndex.get(b) ?? Number.MAX_SAFE_INTEGER)
  );
}

/**
 * The same record with its keys in display order; keys the order doesn't
 * name follow in their own order instead of being dropped.
 */
export function orderByResource<T>(
  perResource: Record<string, T>
): Record<string, T> {
  return Object.fromEntries(
    Object.entries(perResource).sort(([a], [b]) => compareResources(a, b))
  );
}
