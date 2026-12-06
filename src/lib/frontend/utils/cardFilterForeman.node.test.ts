import { filterAvailableCards } from "@/lib/frontend/utils/landCardFilters";
import { sanitizeCardFilters } from "@/lib/frontend/utils/cardFilterPersistence";
import { CardFilterOptions } from "@/types/cardFilter";
import { VERICO_EDITION } from "@/types/editions";
import { cardElementOptions, cardFoilOptions } from "@/types/planner";
import { PlayerLandCard } from "@/types/playerLandCard";
import { describe, expect, it } from "vitest";

const card = (overrides: Partial<PlayerLandCard>): PlayerLandCard => ({
  uid: "worker",
  cardDetailId: 1,
  name: "Worker",
  edition: 19,
  set: "chaos",
  rarity: "common",
  element: cardElementOptions[0],
  subElement: null,
  landBasePP: 100,
  lastUsedDate: null,
  bcx: 1,
  bcxUnbound: 0,
  foil: cardFoilOptions[0],
  level: 1,
  bloodline: "",
  landBoost: null,
  inSet: false,
  onWagon: false,
  onLand: false,
  owned: true,
  owner: "player",
  isListed: false,
  delegated: false,
  landCooldownDate: null,
  survivalDate: null,
  ...overrides,
});

const initialFilters: CardFilterOptions = {
  rarities: [],
  sets: [],
  editions: [],
  promoSets: [],
  rewardSets: [],
  extraSets: [],
  elements: [],
  foils: [],
  minPP: 0,
};

describe("worker foreman filter", () => {
  const cards = [
    card({ uid: "foreman", edition: VERICO_EDITION }),
    card({ uid: "worker" }),
  ];

  it("filters foremen and ordinary workers in both directions", () => {
    expect(
      filterAvailableCards(cards, new Set(), {
        ...initialFilters,
        foreman: true,
      }).map(({ uid }) => uid)
    ).toEqual(["foreman"]);
    expect(
      filterAvailableCards(cards, new Set(), {
        ...initialFilters,
        foreman: false,
      }).map(({ uid }) => uid)
    ).toEqual(["worker"]);
    expect(
      filterAvailableCards(cards, new Set(), initialFilters).map(
        ({ uid }) => uid
      )
    ).toEqual(["foreman", "worker"]);
  });

  it("restores the selected foreman filter from persisted settings", () => {
    expect(sanitizeCardFilters({ foreman: true }, initialFilters).foreman).toBe(
      true
    );
  });
});
