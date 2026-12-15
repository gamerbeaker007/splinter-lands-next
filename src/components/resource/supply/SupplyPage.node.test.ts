import { ResourceSupplyOverview } from "@/types/resourceSupplyOverview";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  historical: undefined as ResourceSupplyOverview[] | undefined,
  selected: [] as string[],
  dailyData: undefined as ResourceSupplyOverview | undefined,
  historicalData: undefined as ResourceSupplyOverview[] | undefined,
}));

vi.mock("@/lib/backend/actions/resources/supply-actions", () => ({
  getRecentResourceSupply: vi.fn(),
  getResourceSupplySeries: vi.fn(),
}));
vi.mock("@/hooks/useAsyncData", () => ({
  useAsyncData: () => ({
    data: mocks.historical,
    loading: false,
    error: null,
  }),
}));
vi.mock("@/components/resource/ResourceIconToggleGroup", () => ({
  ResourceIconToggleGroup: ({ value }: { value: string[] }) => {
    mocks.selected = value;
    return null;
  },
}));
vi.mock("./daily/DailyProductionConsumeOverview", () => ({
  DailyProduceConsumeOverview: ({ data }: { data: ResourceSupplyOverview }) => {
    mocks.dailyData = data;
    return null;
  },
}));
vi.mock("./SupplyConsumptionTable", () => ({
  SupplyConsumptionTable: () => null,
}));
vi.mock("./historical/ProduceConsumeHistoricalOverview", () => ({
  ProduceConsumeHistoricalOverview: ({
    data,
  }: {
    data: ResourceSupplyOverview[];
  }) => {
    mocks.historicalData = data;
    return null;
  },
}));

import { filterResourceSupply, SupplyPage } from "./SupplyPage";

function overview(
  symbols: string[],
  date = "2026-01-01"
): ResourceSupplyOverview {
  return {
    date,
    resource: Object.fromEntries(
      symbols.map((symbol) => [
        symbol,
        {
          kind: "worksite" as const,
          supply: 10,
          trade_hub_supply: 2,
          total_supply: 12,
          daily_production: 3,
          worksite_consume: 1,
          consumes: {},
          net_change: 1,
          window_production: 3,
          window_worksite_consume: 1,
          implied_consume: 2,
          implied_consume_7d: 2,
          other_consume_7d: 1,
          days_7d: 1,
        },
      ])
    ),
  };
}

describe("supply resource selection", () => {
  beforeEach(() => {
    mocks.historical = undefined;
    mocks.selected = [];
    mocks.dailyData = undefined;
    mocks.historicalData = undefined;
  });

  it("enables all resources over the history and shows the last day", () => {
    const symbols = Array.from(
      { length: 36 },
      (_, index) => `RESOURCE${index}`
    );
    mocks.historical = [
      overview(symbols.slice(10), "2026-01-01"),
      overview(symbols.slice(0, 20), "2026-01-02"),
    ];
    renderToStaticMarkup(createElement(SupplyPage));
    expect(new Set(mocks.selected)).toEqual(new Set(symbols));
    expect(Object.keys(mocks.dailyData?.resource ?? {})).toEqual(
      symbols.slice(0, 20)
    );
    expect(Object.keys(mocks.historicalData?.[0].resource ?? {})).toEqual(
      symbols.slice(10)
    );
  });

  it("filters each snapshot without changing amounts or the original data", () => {
    const original = overview(["GRAIN", "WOOD", "NEW"]);
    const filtered = filterResourceSupply(original, new Set(["WOOD", "NEW"]));
    expect(Object.keys(filtered.resource)).toEqual(["WOOD", "NEW"]);
    expect(filtered.resource.WOOD).toEqual(original.resource.WOOD);
    expect(Object.keys(original.resource)).toEqual(["GRAIN", "WOOD", "NEW"]);
    expect(filterResourceSupply(original, new Set()).resource).toEqual({});
  });
});
