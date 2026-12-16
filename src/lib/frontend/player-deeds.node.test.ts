import { clearBrowserCaches } from "@/lib/frontend/browser-cache";
import { loadPlayerDeedCollection } from "@/lib/frontend/player-deeds";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ fetchRegionDataPlayer: vi.fn() }));
vi.mock("@/lib/frontend/spl-browser-api", () => ({
  splBrowser: { fetchRegionDataPlayer: mocks.fetchRegionDataPlayer },
}));

describe("player deed collection in-flight sharing", () => {
  beforeEach(() => {
    clearBrowserCaches();
    mocks.fetchRegionDataPlayer.mockReset();
  });

  it("shares concurrent reads for one player, but a fresh read starts again", async () => {
    let resolveFirst!: (value: object) => void;
    mocks.fetchRegionDataPlayer
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce({ deeds: ["fresh"] });
    const first = loadPlayerDeedCollection("player");
    const shared = loadPlayerDeedCollection("PLAYER");
    expect(shared).toBe(first);
    const fresh = loadPlayerDeedCollection("player", true);
    expect(loadPlayerDeedCollection("player")).toBe(fresh);
    expect(mocks.fetchRegionDataPlayer).toHaveBeenCalledTimes(2);
    resolveFirst({ deeds: ["old"] });
    await expect(first).resolves.toEqual({ deeds: ["old"] });
    await expect(fresh).resolves.toEqual({ deeds: ["fresh"] });
  });

  it("does not cache a failed request", async () => {
    mocks.fetchRegionDataPlayer.mockRejectedValueOnce(new Error("failed"));
    await expect(loadPlayerDeedCollection("player")).rejects.toThrow("failed");
    mocks.fetchRegionDataPlayer.mockResolvedValueOnce({ deeds: [] });
    await expect(loadPlayerDeedCollection("player")).resolves.toEqual({
      deeds: [],
    });
    expect(mocks.fetchRegionDataPlayer).toHaveBeenCalledTimes(2);
  });
});
