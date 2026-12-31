import { createSplReads } from "@/lib/shared/spl/splReads";
import { describe, expect, it, vi } from "vitest";

describe("card market listings", () => {
  it("sends the player's token and keeps only the requested foil", async () => {
    const get = vi.fn().mockResolvedValue([
      { market_id: "a", foil: 1 },
      { market_id: "b", foil: 2 },
    ]);
    const listings = await createSplReads(get).fetchMarketListingsByCard(
      { cardDetailId: 7, foil: 1, edition: 3, type: "rent" },
      "token"
    );

    expect(listings.map((l) => l.market_id)).toEqual(["a"]);
    expect(get).toHaveBeenCalledWith(
      "api",
      "/market/market_query_by_card",
      expect.objectContaining({
        token: "token",
        params: expect.objectContaining({ card_detail_id: 7, type: "rent" }),
      })
    );
  });
});
