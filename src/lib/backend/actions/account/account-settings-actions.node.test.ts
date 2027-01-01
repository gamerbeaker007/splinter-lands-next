import { sign } from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requirePlayer,
  verifySplJwt,
  getAccountGroup,
  linkAltAccount,
  unlinkAltAccount,
} = vi.hoisted(() => ({
  requirePlayer: vi.fn(),
  verifySplJwt: vi.fn(),
  getAccountGroup: vi.fn(),
  linkAltAccount: vi.fn(),
  unlinkAltAccount: vi.fn(),
}));

vi.mock("@/lib/backend/auth/requirePlayer", () => ({ requirePlayer }));
vi.mock("@/lib/backend/api/spl/spl-base-api", () => ({ verifySplJwt }));
vi.mock("@/lib/backend/api/internal/account-settings-data", () => ({
  getAccountGroup,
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
  getAccountGroup.mockResolvedValue({ main: "main", alts: [] });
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

  it("adds accounts to the group when the logged-in player is an alt", async () => {
    requirePlayer.mockResolvedValue("alt");
    getAccountGroup.mockResolvedValue({ main: "main", alts: ["alt"] });
    linkAltAccount.mockResolvedValue({
      group: { main: "main", alts: ["alt", "newalt"] },
    });

    await expect(addAltAccountAction("alt", token("newalt"))).resolves.toEqual({
      group: { main: "main", alts: ["alt", "newalt"] },
    });
    expect(getAccountGroup).toHaveBeenCalledWith("alt");
    expect(linkAltAccount).toHaveBeenCalledWith("main", "newalt");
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

  it("requires the caller to be logged in as the supplied player", async () => {
    requirePlayer.mockRejectedValue(new Error("Not authenticated"));
    await expect(addAltAccountAction("main", token("alt"))).resolves.toEqual({
      error: "Not authenticated",
    });
    expect(linkAltAccount).not.toHaveBeenCalled();
  });
});

describe("removeAltAccountAction", () => {
  it("lets a logged-in group member remove any alt in the group", async () => {
    requirePlayer.mockResolvedValue("alt-a");
    getAccountGroup.mockResolvedValue({
      main: "main",
      alts: ["alt-a", "alt-b"],
    });
    unlinkAltAccount.mockResolvedValue({});
    await removeAltAccountAction("alt-a", "Alt-B");
    expect(getAccountGroup).toHaveBeenCalledWith("alt-a");
    expect(unlinkAltAccount).toHaveBeenCalledWith("main", "alt-b");
  });
});
