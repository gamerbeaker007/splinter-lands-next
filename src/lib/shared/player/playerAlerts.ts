import { determineCardMaxBCX, findCardRarity } from "@/lib/utils/cardUtil";
import {
  PlayerAlerts,
  CountAlert,
  DeedInfo,
  NegativeDecAlert,
  TerrainBoostAlerts,
  StakeItemAlerts,
  TerrainCardInfo,
  UnassignedStakeItem,
} from "@/types/playerAlerts";
import { DeedComplete } from "@/types/deed";
import {
  bestTerrainBonusPct,
  CardElement,
  cardElementColorMap,
  DeedType,
} from "@/types/planner";
import { SplBalance } from "@/types/spl/balance";
import { SplInventory } from "@/types/spl/inventory";
import { SplCardDetails } from "@/types/splCardDetails";
import { SplPlayerCardCollection } from "@/types/splPlayerCardDetails";

/**
 * Player card / deed alerts, computed from the player's own SPL reads
 * (collection, balances, deeds — fetched in the browser) and the shared card
 * details. Pure.
 */

/**
 * Helper to create DeedInfo from a deed
 * Eliminates repeated code for mapping deed to DeedInfo
 */
function createDeedInfo(deed: DeedComplete): DeedInfo {
  return {
    plotId: deed.plot_id,
    regionNumber: deed.region_number,
    plotNumber: deed.plot_number,
    deedType: deed.deed_type ?? "Unknown",
    magicType: deed.magic_type ?? "Unknown",
    plotStatus: deed.plot_status ?? "Unknown",
    rarity: deed.rarity ?? "Unknown",
    worksiteType: deed.worksiteDetail?.worksite_type ?? "Unknown",
    regionName: deed.region_name ?? "Unknown",
    tractNumber: deed.tract_number ?? 0,
    territory: deed.territory ?? "Unknown",
    basePP: deed.stakingDetail?.total_base_pp ?? 0,
    boostPP: deed.stakingDetail?.total_boost_pp ?? 0,
    rationingLite: deed.stakingDetail?.lite_food_discount ?? 0,
  };
}

/** Owned titles / totems that are not staked on any plot. */
export type UnassignedTitlesAndTotems = Omit<
  StakeItemAlerts,
  "unusedPowerCores"
>;

/** A title or totem counts as on land while its stake has started and not ended. */
function isStakedOnLand(item: SplInventory): boolean {
  return item.stake_start_date != null && item.stake_end_date == null;
}

/**
 * Titles (`type: "Title"`) and totems (`type: "Land"`, `sub_type: "Totem"`) in
 * the player's inventory that are not staked on a plot, grouped by name.
 * Items listed on the market are left out: they are not idle by accident.
 */
export function findUnassignedTitlesAndTotems(
  inventory: SplInventory[]
): UnassignedTitlesAndTotems {
  const titles = new Map<string, number>();
  const totems = new Map<string, number>();
  for (const item of inventory) {
    const target =
      item.type === "Title"
        ? titles
        : item.type === "Land" && item.sub_type === "Totem"
          ? totems
          : null;
    if (!target || item.listed || isStakedOnLand(item)) continue;
    target.set(item.name, (target.get(item.name) ?? 0) + 1);
  }
  const toList = (m: Map<string, number>): UnassignedStakeItem[] =>
    [...m].map(([name, count]) => ({ name, count }));
  return {
    unassignedTitles: toList(titles),
    unassignedTotems: toList(totems),
  };
}

/** Total number of titles / totems across the unassigned groups. */
export function countUnassigned(items: UnassignedStakeItem[]): number {
  return items.reduce((sum, i) => sum + i.count, 0);
}

/**
 * Analyzes the player's cards and deeds to identify potential issues.
 * `deeds` must already carry production info (`enrichWithProductionInfo`).
 */
export function buildPlayerAlerts(
  player: string,
  playerCardCollection: SplPlayerCardCollection[],
  playerBalances: SplBalance[],
  enrichedPlayerData: DeedComplete[],
  cardDetails: SplCardDetails[],
  unassigned: UnassignedTitlesAndTotems
): PlayerAlerts {
  const ownedPowerCores = Number(
    playerBalances.find((b) => b.token === "POWER_CORE_PURCHASES")?.balance ?? 0
  );

  // Analyze all alerts in a single pass through deeds
  const {
    countAlerts,
    negativeAlerts,
    powerSourceAlerts,
    tooMuchBasePP,
    rationingLiteAlerts,
  } = analyzeAllDeeds(enrichedPlayerData, ownedPowerCores);

  // Analyze cards for terrain bonuses
  const terrainBoostAlerts = analyzeTerrainBonuses(
    playerCardCollection,
    enrichedPlayerData,
    cardDetails
  );

  const missingBloodLineBoost = analyzeMissingBloodLineBoost(
    player,
    playerCardCollection,
    enrichedPlayerData,
    cardDetails
  );

  return {
    assignedWorkersAlerts: countAlerts,
    noWorkersAlerts: negativeAlerts.noWorkers,
    terrainBoostAlerts: terrainBoostAlerts,
    negativeDECBaseResourceDeeds: negativeAlerts.negativeBaseResource,
    negativeDECSpsDeeds: negativeAlerts.negativeSps,
    tooMuchBasePP: tooMuchBasePP,
    noPowerSource: powerSourceAlerts.noPowerSource,
    powerCoreWhileEnergized: powerSourceAlerts.powerCoreWhileEnergized,
    missingBloodLineBoost: missingBloodLineBoost,
    multipleBloodlineAbilities: findMultipleBloodlineAbilities(
      player,
      playerCardCollection,
      enrichedPlayerData,
      cardDetails
    ),
    rationingLiteAlerts: rationingLiteAlerts,
    stakeItems: {
      unusedPowerCores: powerSourceAlerts.unusedPowerSource,
      ...unassigned,
    },
  };
}

/** Plots with at least two active workers that have the Bloodline ability. */
export function findMultipleBloodlineAbilities(
  player: string,
  cards: SplPlayerCardCollection[],
  deeds: DeedComplete[],
  cardDetails: SplCardDetails[]
): DeedInfo[] {
  const detailsById = new Map(cardDetails.map((detail) => [detail.id, detail]));
  const counts = new Map<string, number>();
  for (const card of cards) {
    if (
      !card.stake_ref_uid ||
      card.stake_end_date != null ||
      (card.delegated_to && card.delegated_to !== player) ||
      card.card_set !== "land" ||
      !Number.isInteger(card.level) ||
      card.level < 1
    )
      continue;

    const abilities = detailsById.get(card.card_detail_id)?.stats
      ?.land_abilities?.[card.level - 1];
    if (!abilities?.some((ability) => ability[0] === "BLOODLINE")) continue;
    counts.set(card.stake_ref_uid, (counts.get(card.stake_ref_uid) ?? 0) + 1);
  }
  return deeds
    .filter((deed) => (counts.get(deed.deed_uid) ?? 0) >= 2)
    .map(createDeedInfo);
}

/**
 * Find missing bloodline based on player cards
 * When there is a card with bloodline boost staked to a deed
 * but there is no other bloodline on the same deed, it will raise an alert
 */
function analyzeMissingBloodLineBoost(
  player: string,
  cards: SplPlayerCardCollection[],
  deeds: DeedComplete[],
  splCardDetails: SplCardDetails[]
): DeedInfo[] {
  const now = new Date();
  const threeDaysInMs = 3 * 24 * 60 * 60 * 1000;
  const alertedDeedUids = new Set<string>();

  // Helper to extract bloodline from card
  const getBloodline = (cardDetailId: number, level: number): string | null => {
    const splCard = splCardDetails.find((cd) => cd.id === cardDetailId);
    const landAbilities = splCard?.stats?.land_abilities[level];
    const bloodlineAbility = landAbilities?.find(
      (ability) => ability[0] === "BLOODLINE"
    );
    return bloodlineAbility ? (bloodlineAbility[2] as string) : null;
  };

  // Group ALL cards by stake_ref_uid for efficient lookup
  const cardsByStakeRef = new Map<string, SplPlayerCardCollection[]>();
  for (const card of cards) {
    // Include all staked cards, regardless of card_set
    const isStaked =
      card.stake_ref_uid !== null &&
      (!card.stake_end_date ||
        new Date(card.stake_end_date).getTime() >
          now.getTime() + threeDaysInMs) &&
      (!card.delegated_to || card.delegated_to === player);

    if (!isStaked) continue;

    const stakeRef = card.stake_ref_uid!;
    if (!cardsByStakeRef.has(stakeRef)) {
      cardsByStakeRef.set(stakeRef, []);
    }
    cardsByStakeRef.get(stakeRef)!.push(card);
  }

  // Check each land card with bloodline ability
  for (const card of cards) {
    const isStakedOnLand =
      card.stake_ref_uid !== null &&
      (!card.stake_end_date ||
        new Date(card.stake_end_date).getTime() >
          now.getTime() + threeDaysInMs);
    const isLandSet = card.card_set === "land";
    const isStakedToPlayer = !card.delegated_to || card.delegated_to === player;

    if (!isStakedOnLand || !isLandSet || !isStakedToPlayer) continue;

    const bloodline = getBloodline(card.card_detail_id, card.level);
    if (!bloodline) continue;

    // Count cards with matching bloodline on the same deed
    const cardsOnSameDeed = cardsByStakeRef.get(card.stake_ref_uid!) || [];
    const bloodlineCount = cardsOnSameDeed.filter((otherCard) => {
      const otherSplCard = splCardDetails.find(
        (cd) => cd.id === otherCard.card_detail_id
      );
      return otherSplCard?.sub_type === bloodline;
    }).length;

    // Need at least 2 cards with the bloodline (the card itself + another)
    if (bloodlineCount < 2 && !alertedDeedUids.has(card.stake_ref_uid!)) {
      alertedDeedUids.add(card.stake_ref_uid!);
    }
  }

  // Convert deed UIDs to DeedInfo objects
  return Array.from(alertedDeedUids)
    .map((deedUid) => deeds.find((d) => d.deed_uid === deedUid))
    .filter((deed): deed is DeedComplete => deed !== undefined)
    .map(createDeedInfo);
}

/**
 * Single-pass analysis of all deeds to extract multiple alert types
 * Much more efficient than looping over deeds multiple times
 */
function analyzeAllDeeds(
  deeds: DeedComplete[],
  ownedPowerCores: number
): {
  countAlerts: CountAlert[];
  negativeAlerts: {
    noWorkers: DeedInfo[];
    negativeBaseResource: NegativeDecAlert[];
    negativeSps: NegativeDecAlert[];
  };
  powerSourceAlerts: {
    unusedPowerSource: number;
    noPowerSource: DeedInfo[];
    powerCoreWhileEnergized: DeedInfo[];
  };
  tooMuchBasePP: DeedInfo[];
  rationingLiteAlerts: DeedInfo[];
} {
  const countAlerts: CountAlert[] = [];
  const noWorkers: DeedInfo[] = [];
  const negativeBaseResource: NegativeDecAlert[] = [];
  const negativeSps: NegativeDecAlert[] = [];
  const noPowerSource: DeedInfo[] = [];
  const powerCoreWhileEnergized: DeedInfo[] = [];
  const tooMuchBasePP: DeedInfo[] = [];
  let numberOfPowerCores = ownedPowerCores;
  const rationingLiteDeeds: DeedInfo[] = [];

  // Single loop through all deeds
  for (const deed of deeds) {
    const deedInfo = createDeedInfo(deed);
    const workersCount = deed.stakingDetail?.worker_count ?? 0;

    // Check for no workers
    if (workersCount === 0) {
      noWorkers.push(deedInfo);
    }

    // Check for workers below 5
    if (workersCount > 0 && workersCount < 5) {
      countAlerts.push({
        assignedCards: workersCount,
        deedInfo,
      });
    }

    // Check for base PP issues
    const basePP = deed.stakingDetail?.total_base_pp ?? 0;
    const cappedBasePP = deed.stakingDetail?.total_base_pp_after_cap ?? 0;
    if (basePP > 100_000 && basePP !== cappedBasePP) {
      tooMuchBasePP.push(deedInfo);
    }
    // Check for negative DEC earnings
    const hasNetDec = deed.productionInfo?.netDEC != null;
    if (hasNetDec && (deed.productionInfo!.netDEC ?? 0) < -0.001) {
      const tokenSymbol = deed.worksiteDetail?.token_symbol;
      const alert: NegativeDecAlert = {
        negativeDecPerHour: deed.productionInfo!.netDEC!,
        deedInfo,
      };

      // Keeps and Castles are left out: their net DEC compares the vault
      // balance with an upkeep that isn't hourly. Ore mines are valued as
      // the individual ores (productionInfo splits them at the base PP).
      if (tokenSymbol === "SPS") {
        negativeSps.push(alert);
      } else if (tokenSymbol && tokenSymbol !== "TAX") {
        negativeBaseResource.push(alert);
      }
    }

    // Check power source issues
    const isEnergized = deed.stakingDetail?.is_energized ?? false;
    const isPowered = deed.stakingDetail?.is_powered ?? false;
    const isPowerCoreStaked = deed.stakingDetail?.is_power_core_staked ?? false;

    if (isPowerCoreStaked && isEnergized) {
      powerCoreWhileEnergized.push(deedInfo);
    }
    if (!isPowered) {
      noPowerSource.push(deedInfo);
    }
    if (isPowerCoreStaked) {
      numberOfPowerCores--;
    }

    //Check rationing lite
    if (
      (deed.stakingDetail?.lite_food_discount ?? 0) < 0 &&
      (deed.stakingDetail?.total_base_pp ?? 0) > 20_000
    ) {
      rationingLiteDeeds.push(deedInfo);
    }
  }

  return {
    countAlerts,
    negativeAlerts: {
      noWorkers,
      negativeBaseResource,
      negativeSps,
    },
    powerSourceAlerts: {
      unusedPowerSource: numberOfPowerCores,
      noPowerSource,
      powerCoreWhileEnergized,
    },
    tooMuchBasePP,
    rationingLiteAlerts: rationingLiteDeeds,
  };
}

/**
 * Analyze cards for terrain bonus issues
 */
function analyzeTerrainBonuses(
  cards: SplPlayerCardCollection[],
  deeds: DeedComplete[],
  cardDetails: SplCardDetails[]
): TerrainBoostAlerts {
  const negative: TerrainCardInfo[] = [];
  const zeroNeutral: TerrainCardInfo[] = [];
  const zeroNonNeutral: TerrainCardInfo[] = [];

  for (const card of cards) {
    if (card.stake_plot == null || card.stake_end_date != null) continue;

    const deed = deeds.find((d) => d.plot_id === card.stake_plot);
    if (!deed) continue;

    const cardDetail = cardDetails.find((cd) => cd.id === card.card_detail_id);
    if (!cardDetail) {
      console.warn(
        `Card details not found for card_detail_id: ${card.card_detail_id}`
      );
      continue;
    }

    const rarity = findCardRarity([cardDetail], card.card_detail_id);
    const maxBcx = determineCardMaxBCX(card.card_set, rarity, card.foil);

    const deedType = deed.deed_type!.toLowerCase() as DeedType;
    const element: CardElement =
      cardElementColorMap[cardDetail.color.toLowerCase()] ??
      ("neutral" as CardElement);
    // Dual-element cards take the best of their two elements, so a secondary
    // color can lift an otherwise negative/zero primary-color terrain boost.
    const secondaryElement: CardElement | null = cardDetail.secondary_color
      ? (cardElementColorMap[cardDetail.secondary_color.toLowerCase()] ?? null)
      : null;
    const boost = bestTerrainBonusPct(deedType, element, secondaryElement);

    const item: TerrainCardInfo = {
      uid: card.uid,
      terrainBoost: boost,
      element,
      cardDetailId: card.card_detail_id,
      cardName: cardDetail.name,
      edition: card.edition,
      foil: card.foil,
      rarity,
      bcx: card.bcx,
      maxBcx,
      basePP: Number(card.land_base_pp),
      deedInfo: createDeedInfo(deed),
    };

    if (boost < 0) negative.push(item);
    else if (boost === 0 && element === "neutral" && item.cardName != "Runi")
      zeroNeutral.push(item);
    else if (boost === 0 && element !== "neutral") zeroNonNeutral.push(item);
  }

  return { negative, zeroNeutral, zeroNonNeutral };
}
