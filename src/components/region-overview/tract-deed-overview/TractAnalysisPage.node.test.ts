import { createElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  state: [] as unknown[],
  stateIndex: 0,
  options: [] as string[],
  value: [] as string[],
  changePlayers: vi.fn<(players: string[]) => void>(),
  changeRegion: vi.fn<(region: number) => void>(),
  changeTract: vi.fn<(tract: number) => void>(),
  deeds: [
    { plot_id: 1, deed_uid: "1", player: "bob" },
    { plot_id: 2, deed_uid: "2", player: "alice" },
    { plot_id: 3, deed_uid: "3", player: "alice" },
    { plot_id: 4, deed_uid: "4", player: null },
  ],
}));

vi.mock("react", async (importOriginal) => {
  const original = await importOriginal<typeof import("react")>();
  return {
    ...original,
    useState: (initial: unknown) => {
      const index = mocks.stateIndex++;
      if (!(index in mocks.state)) mocks.state[index] = initial;
      return [
        mocks.state[index],
        (value: unknown) => {
          mocks.state[index] = value;
        },
      ];
    },
  };
});

vi.mock("@mui/material", () => {
  const Wrapper = ({ children }: { children?: ReactNode }) =>
    createElement("div", null, children);
  return {
    Alert: Wrapper,
    Box: Wrapper,
    LinearProgress: Wrapper,
    TextField: Wrapper,
    ToggleButton: Wrapper,
    ToggleButtonGroup: Wrapper,
    Typography: Wrapper,
    useMediaQuery: () => false,
    useTheme: () => ({ breakpoints: { up: () => "" } }),
    Autocomplete: ({
      options,
      value,
      onChange,
    }: {
      options: string[];
      value: string[];
      onChange: (_event: null, players: string[]) => void;
    }) => {
      mocks.options = options;
      mocks.value = value;
      mocks.changePlayers.mockImplementation((players) =>
        onChange(null, players)
      );
      return null;
    },
  };
});

vi.mock("@/hooks/useCardDetails", () => ({
  useCardDetailsAction: () => ({
    cardDetails: [],
    loading: false,
    error: null,
  }),
}));
vi.mock("@/hooks/useTractDeedData", () => ({
  useTractDeedData: () => ({
    deeds: mocks.deeds,
    loadingText: null,
    error: null,
    warning: null,
    total: mocks.deeds.length,
    progress: 100,
  }),
}));
vi.mock(
  "@/components/player-overview/deed-overview/land-deed-card/LandDeedCard",
  () => ({
    LandDeedCard: ({ deed }: { deed: { deed_uid: string } }) =>
      createElement("div", null, `deed:${deed.deed_uid}`),
  })
);
vi.mock("@/components/ui/LoadingComponent", () => ({ default: () => null }));
vi.mock("../summary/PlayerTopTenTile", () => ({
  default: ({ players }: { players: Record<string, number> }) =>
    createElement("div", null, `summary:${JSON.stringify(players)}`),
}));
vi.mock("./RegionTractSelector", () => ({
  default: ({
    onRegionChange,
    onTractChange,
  }: {
    onRegionChange: (value: number) => void;
    onTractChange: (value: number) => void;
  }) => {
    mocks.changeRegion.mockImplementation(onRegionChange);
    mocks.changeTract.mockImplementation(onTractChange);
    return null;
  },
}));
vi.mock("./ActiveChart", () => ({ default: () => null }));
vi.mock("./ResourcePPChart", () => ({ default: () => null }));
vi.mock("./ResourceRewardChart", () => ({ default: () => null }));
vi.mock("./TaxOwnerTile", () => ({ default: () => null }));
vi.mock("./TotalActiveTile", () => ({ default: () => null }));

import TractAnalysisPage from "./TractAnalysisPage";

function renderPage() {
  mocks.stateIndex = 0;
  return renderToStaticMarkup(createElement(TractAnalysisPage));
}

describe("tract deed player filter", () => {
  beforeEach(() => {
    mocks.state = [];
  });

  it("offers tract players and filters only deed cards, including multiple selections", () => {
    const all = renderPage();
    expect(mocks.options).toEqual(["alice", "bob"]);
    expect(all).toContain("deed:4");

    mocks.changePlayers(["alice"]);
    const filtered = renderPage();
    expect(filtered).toContain("deed:2");
    expect(filtered).toContain("deed:3");
    expect(filtered).not.toContain("deed:1");
    expect(filtered).not.toContain("deed:4");
    expect(filtered.match(/summary:[^<]+/)?.[0]).toBe(
      all.match(/summary:[^<]+/)?.[0]
    );

    mocks.changePlayers(["alice", "bob"]);
    const multiple = renderPage();
    expect(multiple).toContain("deed:1");
    expect(multiple).toContain("deed:2");
    expect(multiple).not.toContain("deed:4");

    mocks.changePlayers([]);
    expect(renderPage()).toContain("deed:4");
  });

  it("clears the selection when the tract or region changes", () => {
    renderPage();
    mocks.changePlayers(["alice"]);
    renderPage();
    mocks.changeTract(2);
    expect(renderPage()).toContain("deed:1");
    expect(mocks.value).toEqual([]);

    mocks.changePlayers(["alice"]);
    renderPage();
    mocks.changeRegion(2);
    expect(renderPage()).toContain("deed:1");
    expect(mocks.value).toEqual([]);
  });
});
