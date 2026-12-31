/**
 * The message a player signs for one on-behalf action. The browser builds it
 * for Keychain and the server rebuilds it from the request it received, so a
 * signature is only good for exactly these listings and prices.
 *
 * Keep it on one line: the Hive Keychain phone app (2.13.1) never signs a
 * message with a line break, the request just times out.
 */

export type OnBehalfAction = "rent" | "renew" | "buy";

export interface OnBehalfItem {
  market_id: string;
  /** Only for "buy". */
  price_dec?: number;
}

export interface OnBehalfApproval {
  /** Browser time in ms, part of the message. */
  issuedAt: number;
  /** Made with the player's Hive posting key. */
  signature: string;
}

export async function onBehalfMessage(
  account: string,
  action: OnBehalfAction,
  items: OnBehalfItem[],
  issuedAt: number
): Promise<string> {
  const listings = JSON.stringify(
    items.map((i) => [i.market_id, i.price_dec ?? null])
  );
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(listings))
  );
  const hash = Array.from(digest, (b) => b.toString(16).padStart(2, "0"));
  const total = items.reduce((sum, i) => sum + (i.price_dec ?? 0), 0);
  const price = action === "buy" ? ` for ${total.toFixed(3)} DEC` : "";

  return [
    `Splinter Lands: ${action} ${items.length} card${items.length === 1 ? "" : "s"}${price}`,
    `Account: @${account.toLowerCase()}`,
    `Time: ${new Date(issuedAt).toISOString()}`,
    `Listings: ${hash.join("")}`,
  ].join(" | ");
}
