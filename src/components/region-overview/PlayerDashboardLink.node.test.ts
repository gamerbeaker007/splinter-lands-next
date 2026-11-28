import { createElement, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RegionTax } from "@/types/regionTax";

const mocks = vi.hoisted(() => ({ setSelectedPlayer: vi.fn() }));

vi.mock("@/lib/frontend/context/PlayerContext", () => ({
  usePlayer: () => ({ setSelectedPlayer: mocks.setSelectedPlayer }),
}));

import { PlayerDashboardLink } from "./PlayerDashboardLink";
import PlayerTopTenTile from "./summary/PlayerTopTenTile";
import { TopCaptureRateList } from "./tax/TopCapturedRateList";
import { TopTaxEarnersList } from "./tax/TopTaxEarnersList";
import TaxOwnerTile from "./tract-deed-overview/TaxOwnerTile";

describe("player dashboard links", () => {
  it("selects the player when navigating to their dashboard", () => {
    const tooltip = PlayerDashboardLink({ player: "alice" });
    const button: unknown = tooltip.props.children;
    expect(isValidElement<{ onClick: () => void }>(button)).toBe(true);
    if (!isValidElement<{ onClick: () => void }>(button)) {
      throw new Error("Expected a dashboard link");
    }
    button.props.onClick();
    expect(mocks.setSelectedPlayer).toHaveBeenCalledWith("alice");
    expect(renderToStaticMarkup(tooltip)).toContain(
      'href="/player-overview/dashboard"'
    );
  });

  it("links known ranked players and the tract tax owner, not placeholders", () => {
    const ranking = renderToStaticMarkup(
      createElement(PlayerTopTenTile, { players: { alice: 2, Unknown: 1 } })
    );
    expect(ranking).toContain("View alice&#x27;s dashboard");
    expect(ranking).not.toContain("View Unknown&#x27;s dashboard");

    const owner = renderToStaticMarkup(
      createElement(TaxOwnerTile, { player: "alice", worksiteType: "KEEP" })
    );
    expect(owner).toContain("View alice&#x27;s dashboard");
    const unknownOwner = renderToStaticMarkup(
      createElement(TaxOwnerTile, { player: "", worksiteType: "KEEP" })
    );
    expect(unknownOwner).not.toContain('href="/player-overview/dashboard"');
  });

  it("links known tax leaderboard owners without linking missing owners", () => {
    const data: RegionTax[] = [
      {
        castleOwner: {
          player: "alice",
          regionUid: "R1",
          regionNumber: 1,
          captureRate: 0.5,
        },
        resourceRewardsPerHour: {},
        capturedTaxInResource: {},
        capturedTaxInDEC: { DEC: 2 },
        perTract: {
          1: {
            keepOwner: {
              regionUid: "R1",
              regionNumber: 1,
              tractNumber: 1,
              captureRate: 0.5,
            },
            resourceRewardsPerHour: {},
            capturedTaxInResource: {},
            capturedTaxInDEC: { DEC: 1 },
          },
        },
      },
    ];

    for (const List of [TopCaptureRateList, TopTaxEarnersList]) {
      const castle = renderToStaticMarkup(
        createElement(List, { data, type: "castle" })
      );
      expect(castle).toContain("View alice&#x27;s dashboard");
      const keep = renderToStaticMarkup(
        createElement(List, { data, type: "keep" })
      );
      expect(keep).toContain("unknown");
      expect(keep).not.toContain('href="/player-overview/dashboard"');
    }
  });
});
