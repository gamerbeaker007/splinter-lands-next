import LandManagerAlertsView from "@/components/land-manager/alerts/LandManagerAlertsView";
import type { LandManagerAlertsInput } from "@/lib/frontend/landManagerAlerts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const input: LandManagerAlertsInput = {
  poolBufferRows: [],
  eligibility: null,
  stakedDEC: [],
  totalRequired: 100,
  worksiteAlerts: {
    loading: false,
    feedPlan: {
      feedable: [],
      shortOnGrain: [],
      grainSpentByRegion: {},
      grainNeededByRegion: {},
    },
    fixTargets: [],
    undeveloped: [],
    hasPending: false,
  },
  buildingAlerts: {
    loading: false,
    awaitingActivation: [],
    claimableOrders: 0,
    hasPending: false,
  },
  playerAlerts: null,
  deedAlerts: null,
};

describe("game alerts with incomplete data", () => {
  it("does not claim the account is healthy when checks failed", () => {
    const render = (dataIncomplete: boolean) =>
      renderToStaticMarkup(
        createElement(LandManagerAlertsView, {
          input,
          alerts: [],
          counts: { error: 0, warning: 0, info: 0 },
          dataIncomplete,
          onFeedWorkers: () => {},
          onFixGrainDeficit: () => {},
        })
      );
    expect(render(false)).toContain("No alerts");
    expect(render(false)).toContain("DEC stake sufficient");
    expect(render(true)).not.toContain("No alerts");
    expect(render(true)).not.toContain("DEC stake sufficient");
  });
});
