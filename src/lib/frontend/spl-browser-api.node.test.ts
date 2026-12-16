import { splBrowser, splLoginInBrowser } from "@/lib/frontend/spl-browser-api";
import { SPL_API_BASE } from "@/lib/shared/config/splApiConfig";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("SPL browser collection timeout", () => {
  it("uses a longer timeout for collections but keeps the default for other reads", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ cards: [] })))
      .mockResolvedValueOnce(new Response(JSON.stringify([])))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "success",
            data: {
              deeds: [],
              building_details: [],
              worksite_details: [],
              staking_details: [],
              has_more: false,
            },
          })
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    await splBrowser.fetchPlayerCardCollection("player");
    await splBrowser.fetchPlayerBalances("player");
    await splBrowser.fetchRegionDataPlayer("player");

    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([
      300_000, 15_000, 120_000,
    ]);
  });
});

describe("SPL browser login", () => {
  it("sends the signature in a POST body and returns the token", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ name: "player", jwt_token: "token" }), {
        status: 200,
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      splLoginInBrowser("player", 123, "signature")
    ).resolves.toEqual({ name: "player", token: "token" });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe(`${SPL_API_BASE}/players/v2/login`);
    expect(options?.method).toBe("POST");
    expect(new Headers(options?.headers).get("Content-Type")).toBe(
      "application/json"
    );
    expect(JSON.parse(String(options?.body))).toEqual({
      name: "player",
      ts: 123,
      sig: "signature",
    });
    expect(options?.redirect).toBe("error");
  });

  it("surfaces SPL errors and rejects responses without a token", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Invalid signature" }))
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ name: "player" })));
    vi.stubGlobal("fetch", fetchMock);

    await expect(splLoginInBrowser("player", 123, "bad")).rejects.toThrow(
      "Invalid signature"
    );
    await expect(splLoginInBrowser("player", 123, "signature")).rejects.toThrow(
      "No token received from Splinterlands"
    );
  });

  it("retries a rate-limited login with the same POST body", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ jwt_token: "token" }))
      );
    vi.stubGlobal("fetch", fetchMock);

    const login = splLoginInBrowser("player", 123, "signature");
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(login).resolves.toEqual({ name: "player", token: "token" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1]?.body).toBe(
      fetchMock.mock.calls[0][1]?.body
    );
  });
});
