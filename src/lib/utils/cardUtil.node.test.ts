import { describe, expect, it } from "vitest";
import { calcBoostedPP } from "@/lib/frontend/utils/plannerCalcs";
import { PlotPlannerData } from "@/types/planner";
import { determineLandBoosts } from "./cardUtil";
import { SplCardDetails } from "@/types/splCardDetails";

describe("determineLandBoosts", () => {
  it("recognizes Essence production abilities", () => {
    const card: SplCardDetails = {
      id: 1,
      name: "Toiling Ox",
      color: "Gray",
      type: "Monster",
      sub_type: "Ox",
      rarity: 3,
      is_starter: false,
      editions: "",
      is_promo: false,
      no_pp: false,
      stats: {
        land_abilities: [[["ESSENCE", 0.1]]],
      },
    };

    const landBoosts = determineLandBoosts("epic", "regular", 1, card);
    expect(landBoosts.produceBoost).toEqual({ ESSENCE: 0.1 });

    const plot: PlotPlannerData = {
      plotRarity: "common",
      plotStatus: "occupied",
      deedType: "plains",
      magicType: "life",
      title: "none",
      totem: "none",
      runi: "none",
      worksiteType: "Outpost",
      regionNumber: 1,
      tractNumber: 1,
      cardInput: [
        {
          id: 1,
          set: "land",
          rarity: "epic",
          bcx: 1,
          foil: "regular",
          element: "neutral",
          bloodline: "Ox",
          landBoosts,
        },
      ],
    };

    expect(calcBoostedPP(1000, plot, 0)).toBeCloseTo(1100);
  });
});
