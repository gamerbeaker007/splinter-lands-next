/**
 * The player's own signature under an on-behalf action — server-side only, no
 * "use server" directive.
 *
 * An SPL token is not enough to rent or buy: any valid one is accepted as a
 * login, also one that leaked from another SPL tool.
 */
import { fetchPostingAuthority } from "@/lib/backend/api/hive/hive-account-api";
import {
  onBehalfMessage,
  type OnBehalfAction,
  type OnBehalfApproval,
  type OnBehalfItem,
} from "@/lib/shared/onBehalfApproval";
import { cryptoUtils, Signature } from "@hiveio/dhive";

/** Either way: `issuedAt` comes from the player's own clock. */
const MAX_AGE_MS = 5 * 60 * 1000;

/** Accepted messages and when they expire: an approval works once. */
const used = new Map<string, number>();

/**
 * Error text unless `player` signed exactly this action with their posting
 * key, recently and not used before; null when they did. Throws when Hive
 * can't be reached.
 */
export async function verifyOnBehalfApproval(
  player: string,
  action: OnBehalfAction,
  items: OnBehalfItem[],
  approval: OnBehalfApproval
): Promise<string | null> {
  const issuedAt = approval?.issuedAt;
  const now = Date.now();
  if (
    !Number.isSafeInteger(issuedAt) ||
    Math.abs(now - issuedAt) > MAX_AGE_MS
  ) {
    return "The signature expired, or your computer's clock is wrong. Please try again.";
  }

  const message = await onBehalfMessage(player, action, items, issuedAt);
  let publicKey: string;
  try {
    publicKey = Signature.fromString(approval.signature)
      .recover(cryptoUtils.sha256(message))
      .toString();
  } catch {
    return "Invalid signature.";
  }
  const posting = await fetchPostingAuthority(player);
  if (
    !posting.keys.some(
      ([key, weight]) => key === publicKey && weight >= posting.threshold
    )
  ) {
    return `The signature does not match the posting key of @${player}.`;
  }

  // No await between the check and the mark, so two copies can't both pass.
  for (const [key, expiresAt] of used) if (expiresAt < now) used.delete(key);
  if (used.has(message)) return "This signature was already used.";
  used.set(message, issuedAt + MAX_AGE_MS);
  return null;
}
