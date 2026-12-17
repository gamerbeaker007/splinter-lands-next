import { Resource } from "@/constants/resource/resource";
import { getDeedWorksiteType } from "@/lib/filters";
import {
  calcCostsWithDEC,
  calcDECPrice,
  determineRecipe,
  parseResourceRecipe,
} from "@/lib/shared/costCalc";
import { oreSplitMinCase } from "@/lib/shared/oreSplit";
import {
  ResourceRecipeItem,
  TAX_RATE,
  WORKSITE_MINT_RATES,
} from "@/lib/shared/statics";
import { DeedComplete } from "@/types/deed";
import {
  deedResourceBoostRules,
  isPlannerWorksiteAllowed,
  plannerWorksiteTypeOptions,
  resourceWorksiteMap,
  WorksiteType,
} from "@/types/planner";
import { Prices } from "@/types/price";
import { ResourceWithDEC } from "@/types/productionInfo";

/**
 * Deed optimisation: for every worksite plot of a player, what each worksite
 * the plot allows would earn (Net DEC per hour) with the workers staked on it
 * now, so a plot running a less profitable worksite stands out.
 *
 * Pure, so it runs in the browser on the player's own SPL deed reads.
 *
 * Every option — the current worksite included — goes through the same model,
 * so they compare like for like:
 *  • production = harvest PP × mint rate (SPS: the daily SPS ratio) after the
 *    region tax, at full site efficiency (the plot is fed);
 *  • consumption = the worksite's recipe on the staked base PP, with the
 *    plot's food discounts (those come from the cards, not the worksite).
 *
 * Harvest PP of another worksite: the boosts that belong to the current
 * worksite are taken off (the deed status boost, e.g. occupied + Shard Mine,
 * and the card abilities boost, which is resource specific), then the deed
 * status boost the other worksite gets on this plot is added. Every other
 * boost (rarity, title, totem, runi, terrain, bloodlines) stays.
 *
 * Keeps and castles are left out.
 */

const FORTS: readonly WorksiteType[] = ["KEEP", "CASTLE"];

export type WorksiteOption = {
  worksite: WorksiteType;
  /** Production resource as the app accounts it (an ore mine as ORE). */
  resource: string;
  harvestPP: number;
  produce: ResourceWithDEC[];
  consume: ResourceWithDEC[];
  /** Sell value of production minus consumption, DEC per hour. */
  netDEC: number;
  isCurrent: boolean;
  /** The current worksite, kept although new ones can no longer be built. */
  isRetired: boolean;
};

export type DeedOptimization = {
  deed: DeedComplete;
  currentWorksite: WorksiteType;
  basePP: number;
  harvestPP: number;
  isConstruction: boolean;
  current: WorksiteOption;
  /** Every option, the current one included, most profitable first. */
  options: WorksiteOption[];
  best: WorksiteOption;
  /** Net DEC per hour the best option adds over the current one (≥ 0). */
  gainDEC: number;
};

export type DeedOptimizationInput = {
  deeds: DeedComplete[];
  prices: Prices;
  /** SPS per harvest PP per hour (`getDailySPSRatio`). */
  spsRatio: number;
  /**
   * Resources not to switch to (e.g. SPS). A plot that makes one of them now
   * still shows it as its current option.
   */
  excludeResources?: readonly string[];
};

/** Gains below this (DEC per hour) are price noise, not an optimisation. */
export const MIN_OPTIMIZATION_GAIN = 0.001;

function priced(
  resource: string,
  amount: number,
  prices: Prices
): ResourceWithDEC {
  return {
    resource: resource as Resource,
    amount,
    buyPriceDEC: calcDECPrice("buy", resource, amount, prices),
    sellPriceDEC: calcDECPrice("sell", resource, amount, prices),
  };
}

const sellValue = (rows: ResourceWithDEC[]) =>
  rows.reduce((sum, row) => sum + Number(row.sellPriceDEC || 0), 0);

function readRecipe(deed: DeedComplete): ResourceRecipeItem[] | undefined {
  try {
    return parseResourceRecipe(deed.worksiteDetail?.resource_recipe);
  } catch {
    return undefined;
  }
}

/**
 * Recipes per worksite as SPL reports them on the player's own deeds (the
 * authority for what a worksite consumes); `determineRecipe` for worksites the
 * player doesn't run.
 */
export function collectWorksiteRecipes(
  deeds: DeedComplete[]
): Map<WorksiteType, ResourceRecipeItem[]> {
  const recipes = new Map<WorksiteType, ResourceRecipeItem[]>();
  for (const deed of deeds) {
    const worksite = getDeedWorksiteType(deed);
    if (!worksite || recipes.has(worksite)) continue;
    if (deed.worksiteDetail?.is_construction) continue;
    const recipe = readRecipe(deed);
    if (recipe) recipes.set(worksite, recipe);
  }
  return recipes;
}

function optionResource(worksite: WorksiteType): string {
  return worksite === "Ore Mine" ? "ORE" : resourceWorksiteMap[worksite];
}

/** Hourly production after the region tax, priced per resource. */
function produceFor(
  resource: string,
  harvestPP: number,
  basePP: number,
  prices: Prices,
  spsRatio: number
): ResourceWithDEC[] {
  const keep = 1 - TAX_RATE;
  if (resource === "ORE") {
    const ore = harvestPP * WORKSITE_MINT_RATES.ORE * keep;
    return Object.entries(oreSplitMinCase(basePP))
      .filter(([, share]) => share > 0)
      .map(([symbol, share]) => priced(symbol, ore * share, prices));
  }
  const rate =
    resource === "SPS" ? spsRatio : (WORKSITE_MINT_RATES[resource] ?? 0);
  return [priced(resource, harvestPP * rate * keep, prices)];
}

/** Worksites this plot allows (no forts), the current one always included. */
export function allowedWorksites(
  deed: DeedComplete,
  currentWorksite: WorksiteType
): WorksiteType[] {
  const deedType = deed.deed_type?.toLowerCase() ?? "";
  const plotStatus = deed.plot_status?.toLowerCase() ?? "";
  const allowed = plannerWorksiteTypeOptions.filter(
    (w) =>
      !FORTS.includes(w) &&
      isPlannerWorksiteAllowed(w, deedType, plotStatus, deed.magic_type)
  );
  return allowed.includes(currentWorksite)
    ? allowed
    : [currentWorksite, ...allowed];
}

function statusBoost(plotStatus: string, worksite: WorksiteType): number {
  return deedResourceBoostRules[plotStatus]?.includes(worksite) ? 1 : 0;
}

/** Optimisation of one deed; null for a plot without a (non-fort) worksite. */
export function optimizeDeed(
  deed: DeedComplete,
  prices: Prices,
  spsRatio: number,
  recipes: Map<WorksiteType, ResourceRecipeItem[]>,
  excludeResources: readonly string[] = []
): DeedOptimization | null {
  if (deed.buildingDetail || deed.building_type) return null;
  const currentWorksite = getDeedWorksiteType(deed);
  if (!currentWorksite || FORTS.includes(currentWorksite)) return null;
  if (!resourceWorksiteMap[currentWorksite]) return null;
  if (deed.plot_status?.toLowerCase() === "kingdom") return null;

  const st = deed.stakingDetail;
  const basePP = st?.total_base_pp_after_cap ?? 0;
  const harvestPP = st?.total_harvest_pp ?? 0;
  const terrainPP = basePP + (st?.total_terrain_boost_pp ?? 0);
  const currentStatusPP = st?.total_deed_status_token_boost_pp ?? 0;
  const abilityPP = st?.total_card_abilities_boost_pp ?? 0;
  const neutralPP = Math.max(0, harvestPP - currentStatusPP - abilityPP);
  const plotStatus = deed.plot_status?.toLowerCase() ?? "";
  const currentResource = optionResource(currentWorksite);
  const grainDiscount = st?.grain_food_discount ?? 0;
  const liteDiscount = st?.lite_food_discount ?? 0;

  const candidates = allowedWorksites(deed, currentWorksite).filter(
    (w) =>
      w === currentWorksite || !excludeResources.includes(optionResource(w))
  );
  const options = candidates.map((worksite): WorksiteOption => {
    const isCurrent = worksite === currentWorksite;
    const resource = optionResource(worksite);
    const pp = isCurrent
      ? harvestPP
      : neutralPP +
        statusBoost(plotStatus, worksite) * terrainPP +
        // Card abilities boost one resource: the current one.
        (resource === currentResource ? abilityPP : 0);

    const produce = produceFor(resource, pp, basePP, prices, spsRatio);
    const recipe =
      recipes.get(worksite) ?? determineRecipe(resourceWorksiteMap[worksite]);
    const consume =
      basePP > 0
        ? calcCostsWithDEC(
            basePP,
            prices,
            1,
            recipe,
            false,
            grainDiscount,
            liteDiscount
          )
        : [];

    return {
      worksite,
      resource,
      harvestPP: pp,
      produce,
      consume,
      netDEC: sellValue(produce) - sellValue(consume),
      isCurrent,
      isRetired: !plannerWorksiteTypeOptions.includes(worksite),
    };
  });

  // Most profitable first; on a tie the current worksite wins.
  options.sort(
    (a, b) => b.netDEC - a.netDEC || Number(b.isCurrent) - Number(a.isCurrent)
  );
  const current = options.find((o) => o.isCurrent)!;
  const best = options[0];

  return {
    deed,
    currentWorksite,
    basePP,
    harvestPP,
    isConstruction: deed.worksiteDetail?.is_construction ?? false,
    current,
    options,
    best,
    gainDEC: Math.max(0, best.netDEC - current.netDEC),
  };
}

export function isOptimizable(opt: DeedOptimization): boolean {
  return !opt.best.isCurrent && opt.gainDEC >= MIN_OPTIMIZATION_GAIN;
}

/** Every worksite deed of the player, the biggest gain first. */
export function optimizeDeeds({
  deeds,
  prices,
  spsRatio,
  excludeResources = [],
}: DeedOptimizationInput): DeedOptimization[] {
  const recipes = collectWorksiteRecipes(deeds);
  return deeds
    .map((deed) =>
      optimizeDeed(deed, prices, spsRatio, recipes, excludeResources)
    )
    .filter((opt): opt is DeedOptimization => opt !== null)
    .sort(
      (a, b) =>
        b.gainDEC - a.gainDEC ||
        b.current.netDEC - a.current.netDEC ||
        (a.deed.plot_id ?? 0) - (b.deed.plot_id ?? 0)
    );
}

export type DeedOptimizationSummary = {
  plots: number;
  optimizable: number;
  currentNetDEC: number;
  gainDEC: number;
};

export function summarizeOptimizations(
  opts: DeedOptimization[]
): DeedOptimizationSummary {
  let optimizable = 0;
  let currentNetDEC = 0;
  let gainDEC = 0;
  for (const opt of opts) {
    currentNetDEC += opt.current.netDEC;
    if (isOptimizable(opt)) {
      optimizable += 1;
      gainDEC += opt.gainDEC;
    }
  }
  return { plots: opts.length, optimizable, currentNetDEC, gainDEC };
}
