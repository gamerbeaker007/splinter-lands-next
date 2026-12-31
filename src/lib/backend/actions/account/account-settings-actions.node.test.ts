import { sign } from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requirePlayer, verifySplJwt, linkAltAccount, unlinkAltAccount } =
  vi.hoisted(() => ({
    requirePlayer: vi.fn(),
    verifySplJwt: vi.fn(),
    linkAltAccount: vi.fn(),
    unlinkAltAccount: vi.fn(),
  }));

vi.mock("@/lib/backend/auth/requirePlayer", () => ({ requirePlayer }));
vi.mock("@/lib/backend/api/spl/spl-base-api", () => ({ verifySplJwt }));
vi.mock("@/lib/backend/api/internal/account-settings-data", () => ({
  getAccountGroup: vi.fn(),
  linkAltAccount,
  unlinkAltAccount,
}));

import {
  addAltAccountAction,
  removeAltAccountAction,
} from "./account-settings-actions";

const token = (sub: string, expiresIn = 3600) =>
  sign({ sub, exp: Math.floor(Date.now() / 1000) + expiresIn }, "secret");

beforeEach(() => {
  vi.resetAllMocks();
  requirePlayer.mockResolvedValue("main");
  verifySplJwt.mockResolvedValue("valid");
  linkAltAccount.mockResolvedValue({ group: { main: "main", alts: ["alt"] } });
});

describe("addAltAccountAction", () => {
  it("links the account the verified token belongs to", async () => {
    const altToken = token("alt");
    await expect(addAltAccountAction("main", altToken)).resolves.toEqual({
      group: { main: "main", alts: ["alt"] },
    });
    expect(verifySplJwt).toHaveBeenCalledWith("alt", altToken);
    expect(linkAltAccount).toHaveBeenCalledWith("main", "alt");
  });

  it.each(["invalid", "error"])(
    "stores nothing when Splinterlands answers %s",
    async (answer) => {
      verifySplJwt.mockResolvedValue(answer);
      const result = await addAltAccountAction("main", token("victim"));
      expect(result.error).toBeTruthy();
      expect(linkAltAccount).not.toHaveBeenCalled();
    }
  );

  it("rejects an expired token without asking Splinterlands", async () => {
    const result = await addAltAccountAction("main", token("alt", -60));
    expect(result.error).toBeTruthy();
    expect(verifySplJwt).not.toHaveBeenCalled();
    expect(linkAltAccount).not.toHaveBeenCalled();
  });

  it("requires the caller to be logged in as the main account", async () => {
    requirePlayer.mockRejectedValue(new Error("Not authenticated"));
    await expect(addAltAccountAction("main", token("alt"))).resolves.toEqual({
      error: "Not authenticated",
    });
    expect(linkAltAccount).not.toHaveBeenCalled();
  });
});

describe("removeAltAccountAction", () => {
  it("acts as the verified player", async () => {
    unlinkAltAccount.mockResolvedValue({});
    await removeAltAccountAction("main", "Alt");
    expect(unlinkAltAccount).toHaveBeenCalledWith("main", "alt");
  });
});
