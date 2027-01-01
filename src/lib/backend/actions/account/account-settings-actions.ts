"use server";

import {
  AccountGroupResult,
  getAccountGroup,
  linkAltAccount,
  unlinkAltAccount,
} from "@/lib/backend/api/internal/account-settings-data";
import { verifySplJwt } from "@/lib/backend/api/spl/spl-base-api";
import { requirePlayer } from "@/lib/backend/auth/requirePlayer";
import { validateSplJwt } from "@/lib/backend/jwt/splJwtValidation";
import { formatError } from "@/lib/frontend/errorFormat";
import type { AccountGroup } from "@/types/accountSettings";

/** The main account and alt accounts `player` (the logged-in one) belongs to. */
export async function getAccountGroupAction(
  player: string
): Promise<AccountGroup> {
  return getAccountGroup((await requirePlayer(player)).toLowerCase());
}

/**
 * Links an alt account to the logged-in player's account group.
 *
 * `altToken` is the SPL token the browser got by signing in as the alt account.
 * It is the proof of ownership and nothing more: verified with Splinterlands
 * here, then dropped. It never becomes a session, is not stored and not cached.
 */
export async function addAltAccountAction(
  player: string,
  altToken: string
): Promise<AccountGroupResult> {
  try {
    const loggedInPlayer = (await requirePlayer(player)).toLowerCase();

    const decoded = validateSplJwt(altToken);
    if (!decoded.valid || !decoded.username) {
      return { error: "Invalid token from Splinterlands" };
    }
    const verified = await verifySplJwt(decoded.username, altToken);
    if (verified !== "valid") {
      return {
        error:
          verified === "error"
            ? "Could not verify the account with Splinterlands, please try again"
            : "Splinterlands rejected the login token",
      };
    }

    const { main } = await getAccountGroup(loggedInPlayer);
    return await linkAltAccount(main, decoded.username.toLowerCase());
  } catch (error) {
    return { error: formatError(error) };
  }
}

/** Unlinks an alt account in the logged-in player's group. */
export async function removeAltAccountAction(
  player: string,
  alt: string
): Promise<{ error?: string }> {
  try {
    const verified = (await requirePlayer(player)).toLowerCase();
    const { main } = await getAccountGroup(verified);
    return await unlinkAltAccount(main, alt.toLowerCase());
  } catch (error) {
    return { error: formatError(error) };
  }
}
