import { VERICO_EDITION } from "@/types/editions";
import type { LandBoost } from "@/types/planner/domain";

/**
 * Foremen (whitepaper "Foremen" → building level limits). A building only
 * uses base PP up to the lower of two caps:
 * - its level's cap (20k per level, `BuildingLevelStats.basePpCap`), and
 * - its foreman's cap: 100k × CC / max CC of the card's foil (black foil
 *   always 100k). The best foreman counts; the others are ordinary workers.
 * Without a foreman the building's PP is 0. Foremen use a normal worker slot,
 * and the cap applies to base PP before terrain modifiers.
 *
 * Pure; the on-chain truth for the current workers is the deed's
 * `total_base_pp_cap` / `foreman_base_pp_cap`. This is for staged changes.
 */

export const FOREMAN_MAX_BASE_PP_CAP = 100_000;

/** The part of a staged worker the foreman rules need. */
export interface ForemanCandidate {
  name: string;
  edition: number;
  /** Numeric foil id; 3 and 4 are black foil. */
  foil: number;
  bcx: number;
  maxBcx: number;
  landBasePP: number;
  landBoosts?: LandBoost | null;
}

function hasLandAbility(boosts: LandBoost | null | undefined): boolean {
  if (!boosts) return false;
  return (
    Object.values(boosts.produceBoost ?? {}).some((v) => v !== 0) ||
    boosts.consumeGrainDiscount !== 0 ||
    boosts.liteConsumeGrainDiscount !== 0 ||
    boosts.bloodlineBoost !== 0 ||
    boosts.decDiscount !== 0 ||
    boosts.replacePowerCore ||
    boosts.laborLuck
  );
}

/**
 * Any card with Land abilities is a foreman (the Land cards, ElectroFox,
 * Lumina Lightweaver, every Visions of Verico card).
 */
export function isForeman(
  card: Pick<ForemanCandidate, "edition" | "landBoosts">
): boolean {
  return card.edition === VERICO_EDITION || hasLandAbility(card.landBoosts);
}

/** Max base PP a foreman lets a building use; 0 for a non-foreman. */
export function foremanBasePpCap(card: ForemanCandidate): number {
  if (!isForeman(card)) return 0;
  if (card.foil === 3 || card.foil === 4) return FOREMAN_MAX_BASE_PP_CAP;
  if (card.maxBcx <= 0) return 0;
  return FOREMAN_MAX_BASE_PP_CAP * Math.min(1, card.bcx / card.maxBcx);
}

export interface BuildingBasePpCheck {
  /** Base PP of the workers (before terrain modifiers). */
  basePp: number;
  levelCap: number;
  /** The best foreman's cap; 0 without a foreman. */
  foremanCap: number;
  foreman: ForemanCandidate | null;
  /** The lower of the two caps: what the building can use. */
  cap: number;
  /** Base PP above the cap, which the building doesn't use. */
  wasted: number;
  /** Unused base PP per worker, in the same order as the input workers. */
  wastedByCard: number[];
}

export function checkBuildingBasePp(
  workers: ForemanCandidate[],
  levelCap: number
): BuildingBasePpCheck {
  let foreman: ForemanCandidate | null = null;
  let foremanCap = 0;
  for (const card of workers) {
    const cap = foremanBasePpCap(card);
    if (cap > foremanCap) {
      foremanCap = cap;
      foreman = card;
    }
  }
  const basePp = workers.reduce((sum, card) => sum + card.landBasePP, 0);
  const cap = Math.min(levelCap, foremanCap);
  let remainingCap = cap;
  const wastedByCard = workers.map((card) => {
    const usable = Math.min(card.landBasePP, Math.max(0, remainingCap));
    remainingCap = Math.max(0, remainingCap - usable);
    return Math.max(0, card.landBasePP - usable);
  });
  return {
    basePp,
    levelCap,
    foremanCap,
    foreman,
    cap,
    wasted: Math.max(0, basePp - cap),
    wastedByCard,
  };
}
