import { clearBrowserCaches } from "@/lib/frontend/browser-cache";
import { loadPlayerInventory } from "@/lib/frontend/player-data";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchPlayerInventory: vi.fn(),
  getSplSessionFor: vi.fn(),
}));
vi.mock("@/lib/frontend/spl-browser-api", () => ({
  splBrowser: { fetchPlayerInventory: mocks.fetchPlayerInventory },
}));
vi.mock("@/lib/frontend/splSession", () => ({
  getSplSessionFor: mocks.getSplSessionFor,
}));

describe("loadPlayerInventory (owner-only on SPL)", () => {
  beforeEach(() => {
    clearBrowserCaches();
    mocks.fetchPlayerInventory.mockReset();
    mocks.getSplSessionFor.mockReset();
  });

  it("reads with the player's own token", async () => {
    mocks.getSplSessionFor.mockReturnValue({ username: "me", token: "jwt" });
    mocks.fetchPlayerInventory.mockResolvedValue([{ uid: "I-1" }]);
    await expect(loadPlayerInventory("ME")).resolves.toEqual([{ uid: "I-1" }]);
    expect(mocks.getSplSessionFor).toHaveBeenCalledWith("me");
    expect(mocks.fetchPlayerInventory).toHaveBeenCalledWith("me", "jwt");
  });

  it("makes no request without that token (logged out or another player)", async () => {
    mocks.getSplSessionFor.mockReturnValue(null);
    await expect(loadPlayerInventory("someone")).resolves.toBeNull();
    expect(mocks.fetchPlayerInventory).not.toHaveBeenCalled();
  });
});
