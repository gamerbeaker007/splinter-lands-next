import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  requireFreshPlayer: vi.fn(),
  verifyOnBehalfApproval: vi.fn(),
  broadcastOpsAsService: vi.fn(),
  authority: vi.fn(),
}));
vi.mock("@/lib/backend/auth/requireFreshPlayer", () => ({
  requireFreshPlayer: m.requireFreshPlayer,
}));
vi.mock("@/lib/backend/auth/verifyOnBehalfApproval", () => ({
  verifyOnBehalfApproval: m.verifyOnBehalfApproval,
}));
vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { warn: vi.fn() },
}));
vi.mock("./hiveBroadcastService", () => ({
  broadcastOpsAsService: m.broadcastOpsAsService,
}));
vi.mock("./splAuthorityService", () => ({
  getServiceAccount: () => "service",
  isServiceBroadcastConfigured: () => true,
  getRentalAuthorityInfo: m.authority,
  getPurchaseAuthorityInfo: m.authority,
}));

import { runOnBehalf } from "./onBehalfService";

const buildOps = vi.fn((service: string, player: string) => [
  ["custom_json", { service, player }] as [string, object],
]);
const items = [{ market_id: "a" }, { market_id: "b" }];
const approval = { issuedAt: 1, signature: "sig" };
const run = (findExisting = async () => new Set(["a", "b"])) =>
  runOnBehalf({
    account: "Alice",
    action: "rent",
    items,
    approval,
    findExisting,
    buildOps,
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.requireFreshPlayer.mockResolvedValue("alice");
  m.verifyOnBehalfApproval.mockResolvedValue(null);
  m.authority.mockResolvedValue({ authorized: true });
  m.broadcastOpsAsService.mockResolvedValue({ success: true, txIds: ["t"] });
});

describe("runOnBehalf", () => {
  it("signs for the verified player once every check passes", async () => {
    await expect(run()).resolves.toMatchObject({ success: true });
    expect(buildOps).toHaveBeenCalledWith("service", "alice");
    expect(m.broadcastOpsAsService).toHaveBeenCalledOnce();
    expect(m.verifyOnBehalfApproval).toHaveBeenCalledWith(
      "alice",
      "rent",
      items,
      approval
    );
  });

  it("sends nothing with only a valid SPL token", async () => {
    m.verifyOnBehalfApproval.mockResolvedValue("Invalid signature.");
    await expect(run()).resolves.toMatchObject({ success: false });
    m.verifyOnBehalfApproval.mockRejectedValue(new Error("Hive down"));
    await expect(run()).resolves.toMatchObject({ success: false });
    expect(m.broadcastOpsAsService).not.toHaveBeenCalled();
  });

  it.each([
    ["not this account", () => m.requireFreshPlayer.mockResolvedValue(null)],
    [
      "no authority granted",
      () => m.authority.mockResolvedValue({ authorized: false }),
    ],
  ])("sends nothing: %s", async (_name, arrange) => {
    arrange();
    const result = await run();
    expect(result.success).toBe(false);
    expect(m.broadcastOpsAsService).not.toHaveBeenCalled();
  });

  it("sends nothing when a listing is gone or can't be checked", async () => {
    await expect(run(async () => new Set(["a"]))).resolves.toMatchObject({
      error: expect.stringMatching(/1 of 2 listings/),
    });
    await expect(
      run(async () => {
        throw new Error("429");
      })
    ).resolves.toMatchObject({
      error: expect.stringMatching(/Could not check/),
    });
    expect(m.broadcastOpsAsService).not.toHaveBeenCalled();
  });
});
