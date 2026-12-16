import { createSplReads } from "@/lib/shared/spl/splReads";
import { describe, expect, it, vi } from "vitest";

const page = (uid: string, hasMore: boolean, nextCursor?: number) => ({
  status: "success",
  data: {
    deeds: [{ deed_uid: uid, player: "player" }],
    building_details: [{ deed_uid: uid }],
    worksite_details: [{ deed_uid: uid }],
    staking_details: [{ deed_uid: uid }],
    has_more: hasMore,
    next_cursor: nextCursor,
  },
});

describe("player deed collection", () => {
  it("requests the collection once for a single-page account", async () => {
    const get = vi.fn().mockResolvedValue(page("one", false));
    const result = await createSplReads(get).fetchRegionDataPlayer("player");

    expect(result.deeds.map((deed) => deed.deed_uid)).toEqual(["one"]);
    expect(get).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledWith("vapi", "/land/deeds", {
      params: { player: "player", status: "collection" },
      timeoutMs: 120_000,
    });
  });

  it("uses the returned cursor to collect all deeds and details for large accounts", async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce(page("one", true, 11381))
      .mockResolvedValueOnce(page("two", false));
    const result = await createSplReads(get).fetchRegionDataPlayer("player");

    for (const rows of [
      result.deeds,
      result.building_details,
      result.worksite_details,
      result.staking_details,
    ]) {
      expect(rows.map((row) => row.deed_uid)).toEqual(["one", "two"]);
    }
    expect(get).toHaveBeenLastCalledWith("vapi", "/land/deeds", {
      params: { player: "player", status: "collection", offset: 11381 },
      timeoutMs: 120_000,
    });
  });

  it("rejects invalid or non-advancing cursors instead of returning partial data", async () => {
    for (const cursor of [undefined, 0, NaN]) {
      const get = vi.fn().mockResolvedValue(page("one", true, cursor));
      await expect(
        createSplReads(get).fetchRegionDataPlayer("player")
      ).rejects.toThrow("Invalid player deed collection cursor");
    }
    const get = vi.fn().mockResolvedValue(page("one", true, 10));
    await expect(
      createSplReads(get).fetchRegionDataPlayer("player")
    ).rejects.toThrow("Invalid player deed collection cursor");
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("rejects a response without pagination metadata", async () => {
    const response = page("one", false);
    const data = { ...response.data };
    Reflect.deleteProperty(data, "has_more");

    const get = vi.fn().mockResolvedValue({ ...response, data });

    await expect(
      createSplReads(get).fetchRegionDataPlayer("player")
    ).rejects.toThrow("Invalid player deed collection pagination");
  });
});
