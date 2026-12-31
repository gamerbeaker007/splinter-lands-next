import { onBehalfMessage } from "@/lib/shared/onBehalfApproval";
import { cryptoUtils, PrivateKey } from "@hiveio/dhive";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchPostingAuthority = vi.hoisted(() => vi.fn());
vi.mock("@/lib/backend/api/hive/hive-account-api", () => ({
  fetchPostingAuthority,
}));

import { verifyOnBehalfApproval } from "./verifyOnBehalfApproval";

const postingKey = PrivateKey.fromSeed("alice-posting");
const items = [
  { market_id: "a", price_dec: 10 },
  { market_id: "b", price_dec: 2.5 },
];
let clock = Date.parse("2026-12-31T12:00:00Z");

async function approve(key = postingKey, issuedAt = Date.now()) {
  const message = await onBehalfMessage("alice", "buy", items, issuedAt);
  const signature = key.sign(cryptoUtils.sha256(message)).toString();
  return { issuedAt, signature };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime((clock += 60 * 60 * 1000));
  fetchPostingAuthority.mockReset().mockResolvedValue({
    threshold: 1,
    keys: [[postingKey.createPublic().toString(), 1]],
  });
});
afterEach(() => vi.useRealTimers());

describe("verifyOnBehalfApproval", () => {
  it("shows the action and total to the player", async () => {
    await expect(
      onBehalfMessage("Alice", "buy", items, Date.now())
    ).resolves.toMatch(
      /^Splinter Lands: buy 2 cards for 12\.500 DEC \| Account: @alice \| /
    );
  });

  it("accepts the player's signature once", async () => {
    const approval = await approve();
    await expect(
      verifyOnBehalfApproval("alice", "buy", items, approval)
    ).resolves.toBeNull();
    await expect(
      verifyOnBehalfApproval("alice", "buy", items, approval)
    ).resolves.toMatch(/already used/);
  });

  it("accepts only one of two simultaneous copies", async () => {
    const approval = await approve();
    const results = await Promise.all([
      verifyOnBehalfApproval("alice", "buy", items, approval),
      verifyOnBehalfApproval("alice", "buy", items, approval),
    ]);
    expect(results.filter((r) => r === null)).toHaveLength(1);
  });

  it("does not cover other listings, prices, actions or players", async () => {
    const approval = await approve();
    const [a, b] = items;
    for (const [player, action, changed] of [
      ["alice", "buy", [a, { ...b, market_id: "c" }]],
      ["alice", "buy", [a, { ...b, price_dec: 9999 }]],
      ["alice", "buy", [a]],
      ["alice", "rent", items],
      ["bob", "buy", items],
    ] as const) {
      await expect(
        verifyOnBehalfApproval(player, action, [...changed], approval)
      ).resolves.toMatch(/does not match/);
    }
  });

  it("rejects another key, a too weak key and garbage", async () => {
    await expect(
      verifyOnBehalfApproval(
        "alice",
        "buy",
        items,
        await approve(PrivateKey.fromSeed("mallory"))
      )
    ).resolves.toMatch(/does not match/);
    await expect(
      verifyOnBehalfApproval("alice", "buy", items, {
        issuedAt: Date.now(),
        signature: "garbage",
      })
    ).resolves.toBe("Invalid signature.");
    fetchPostingAuthority.mockResolvedValue({
      threshold: 2,
      keys: [[postingKey.createPublic().toString(), 1]],
    });
    await expect(
      verifyOnBehalfApproval("alice", "buy", items, await approve())
    ).resolves.toMatch(/does not match/);
  });

  it("rejects old, far-future and missing approvals", async () => {
    const sixMinutes = 6 * 60 * 1000;
    for (const issuedAt of [Date.now() - sixMinutes, Date.now() + sixMinutes]) {
      await expect(
        verifyOnBehalfApproval(
          "alice",
          "buy",
          items,
          await approve(postingKey, issuedAt)
        )
      ).resolves.toMatch(/expired/);
    }
    await expect(
      verifyOnBehalfApproval("alice", "buy", items, undefined as never)
    ).resolves.toMatch(/expired/);
  });
});
