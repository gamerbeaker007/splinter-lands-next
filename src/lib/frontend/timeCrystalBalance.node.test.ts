import { getTimeCrystalBalance } from "@/lib/frontend/land-data";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchPlayerBalances: vi.fn(),
}));

vi.mock("@/lib/frontend/spl-browser-api", () => ({
  splBrowser: { fetchPlayerBalances: mocks.fetchPlayerBalances },
}));

describe("Time Crystal wallet balance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads the owned TC wallet token balance", async () => {
    mocks.fetchPlayerBalances.mockResolvedValue([
      { player: "beaker007", token: "TC", balance: "91429.022" },
    ]);

    await expect(getTimeCrystalBalance("beaker007")).resolves.toBe(91429.022);
    expect(mocks.fetchPlayerBalances).toHaveBeenCalledWith("beaker007", ["TC"]);
  });

  it("rejects an invalid wallet balance instead of permitting a spend", async () => {
    mocks.fetchPlayerBalances.mockResolvedValue([
      { player: "beaker007", token: "TC", balance: "invalid" },
    ]);

    await expect(getTimeCrystalBalance("beaker007")).rejects.toThrow(
      "invalid Time Crystal balance"
    );
  });
});
