import { describe, expect, it } from "vitest";
import {
  buildingRulesApply,
  buildingStakeIssues,
  effectiveBuildingPp,
  isBorrowedCard,
  minAllowedWorkOrderPp,
  projectWorkOrderPp,
} from "./building-staking-rules";

const base = {
  player: "cryptomancer",
  cards: [{ name: "Own", owner: "cryptomancer" }],
  hasRuni: false,
  minAllowedPp: 0,
  currentPp: 31_434.636,
  nextPp: 31_434.636,
  extraDecNeeded: 0,
  decBalance: 1000,
};

describe("building staking rules", () => {
  it("knows delegated-in / rented cards by their owner", () => {
    expect(isBorrowedCard({ owner: "someone" }, "cryptomancer")).toBe(true);
    expect(isBorrowedCard({ owner: "Cryptomancer" }, "cryptomancer")).toBe(
      false
    );
    expect(isBorrowedCard({}, "cryptomancer")).toBe(false);
  });

  it("applies building rules while a building exists or is built", () => {
    expect(buildingRulesApply({ buildingDetail: null })).toBe(false);
    expect(
      buildingRulesApply({ buildingDetail: { building_type: "mill" } })
    ).toBe(true);
  });

  // QA plot 202: kyl3's STEW order needs 31,434.636 PP/h.
  it("takes the highest minimum of other players' unfinished orders", () => {
    const now = Date.parse("2026-12-04T06:30:00Z");
    const queue = [
      {
        player: "kyl3",
        start_date: "2026-12-04T06:02:42.000Z",
        end_date: "2026-12-04T07:11:24.000Z",
        min_allowed_work_order_pp: 31_434.636,
      },
      {
        player: "cryptomancer",
        start_date: "2026-12-04T07:11:24.000Z",
        end_date: "2026-12-04T09:00:00.000Z",
        min_allowed_work_order_pp: 50_000,
      },
      {
        player: "jarvie",
        start_date: "2026-12-04T01:00:00.000Z",
        end_date: "2026-12-04T02:00:00.000Z",
        min_allowed_work_order_pp: 90_000,
      },
    ];
    expect(minAllowedWorkOrderPp(queue, "cryptomancer", now)).toBe(31_434.636);
    expect(minAllowedWorkOrderPp([], "cryptomancer", now)).toBe(0);
  });

  it("projects the building PP through the base PP cap", () => {
    expect(effectiveBuildingPp(30_000, { basePp: 40_000, cap: 20_000 })).toBe(
      15_000
    );
    expect(effectiveBuildingPp(30_000, { basePp: 10_000, cap: 0 })).toBe(0);
    expect(projectWorkOrderPp(31_434.636, 30_000, 15_000)).toBeCloseTo(
      15_717.318
    );
  });

  it("passes a change SPL accepts", () => {
    expect(buildingStakeIssues(base)).toEqual([]);
  });

  it("names every reason SPL would refuse", () => {
    const issues = buildingStakeIssues({
      ...base,
      cards: [{ name: "Rented One", owner: "lender" }],
      hasRuni: true,
      minAllowedPp: 31_434.636,
      nextPp: 20_000,
      extraDecNeeded: 500,
      decBalance: 100,
    });
    expect(issues).toHaveLength(4);
    expect(issues[0]).toMatch(/Rented One/);
    expect(issues[1]).toMatch(/Runi/);
    expect(issues[2]).toMatch(/31,435 PP/);
    expect(issues[3]).toMatch(/500 DEC/);
  });

  it("lets production rise even when it is below the minimum", () => {
    expect(
      buildingStakeIssues({
        ...base,
        minAllowedPp: 40_000,
        currentPp: 20_000,
        nextPp: 30_000,
      })
    ).toEqual([]);
  });
});
