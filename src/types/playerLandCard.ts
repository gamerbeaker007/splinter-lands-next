import { CardSetName } from "./editions";
import {
  CardBloodline,
  CardElement,
  CardFoil,
  CardRarity,
  LandBoost,
} from "./planner";

/**
 * A player's land-eligible card, normalized for display and scoring.
 *
 * Intentionally feature-neutral: consumed by both the planning Playground and
 * the Land Manager Production page. Do not couple this to either feature — the
 * Playground may be removed in a future release.
 */
export type PlayerLandCard = {
  uid: string;
  cardDetailId: number;
  name: string;
  edition: number;
  set: CardSetName;
  rarity: CardRarity;
  element: CardElement;
  /** Secondary element for dual-element cards; null when single-color. */
  subElement: CardElement | null;
  landBasePP: number;
  lastUsedDate: string | null;
  bcx: number;
  bcxUnbound: number;
  foil: CardFoil;
  level: number;
  bloodline: CardBloodline;
  landBoost: LandBoost | null;
  inSet: boolean;
  onWagon: boolean;
  /** Currently staked on a land plot. */
  onLand: boolean;
  /** Owned by the player (not delegated in from another account). */
  owned: boolean;
  /** The account that owns the card (`player`); differs when delegated in or rented. */
  owner: string;
  /** is listed on the market */
  isListed: boolean;
  /** Delegated out to another account. */
  delegated: boolean;
  /** Land (unstake) cooldown end date, if any. */
  landCooldownDate: string | null;
  /** Survival cooldown end date, if any. */
  survivalDate: string | null;
};
