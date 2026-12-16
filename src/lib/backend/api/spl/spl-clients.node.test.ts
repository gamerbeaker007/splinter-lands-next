import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { splBaseClient, splServerReads } from "./spl-clients";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SPL server collection timeout", () => {
  it("uses a longer timeout for collections without changing the client default", async () => {
    const get = vi
      .spyOn(splBaseClient, "get")
      .mockResolvedValueOnce({ data: { cards: [] } })
      .mockResolvedValueOnce({ data: [] });

    await splServerReads.fetchPlayerCardCollection("player");
    await splServerReads.fetchPlayerBalances("player");

    expect(get.mock.calls[0][1]?.timeout).toBe(300_000);
    expect(get.mock.calls[1][1]?.timeout).toBeUndefined();
    expect(splBaseClient.defaults.timeout).toBe(60_000);
  });
});
