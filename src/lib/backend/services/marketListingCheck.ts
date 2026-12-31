/**
 * Live existence checks for on-behalf actions — server-side only. The server
 * has to know the truth before it signs, so these are not browser reads.
 */
import { splLiveReads } from "@/lib/backend/api/spl/spl-clients";
import { isRentedByPlayer } from "@/lib/utils/cardUtil";
import type { MarketListingRef } from "@/types/landManager";
import { cookies } from "next/headers";
import pLimit from "p-limit";

/** One market read each; a plan uses at most 15 (`MAX_CANDIDATE_TUPLES`). */
export const MAX_CARDS_PER_CHECK = 30;
const READ_CONCURRENCY = 5;

function isListingRef(ref: unknown): ref is MarketListingRef {
  const r = ref as MarketListingRef | null;
  return (
    typeof r?.market_id === "string" &&
    [r.card_detail_id, r.foil, r.edition].every(
      (n) => Number.isSafeInteger(n) && n >= 0
    )
  );
}

/** Error text when the references are malformed; null when fine. */
export function validateListingRefs(refs: unknown): string | null {
  return Array.isArray(refs) && refs.every(isListingRef)
    ? null
    : "Invalid listings.";
}

/** The logged-in player's SPL token; `runOnBehalf` has just verified it. */
async function playerToken(): Promise<string | undefined> {
  return (await cookies()).get("jwt_token")?.value;
}

/** The ids of `refs` that are on the market now, with the plan's own query. */
export async function findOpenListings(
  refs: MarketListingRef[],
  type: "rent" | "sell"
): Promise<Set<string>> {
  const cards = new Map(
    refs.map((r) => [`${r.card_detail_id}|${r.foil}|${r.edition}`, r])
  );
  if (cards.size > MAX_CARDS_PER_CHECK) {
    throw new Error(`Too many different cards (${cards.size})`);
  }
  const token = await playerToken();
  const limit = pLimit(READ_CONCURRENCY);
  const pages = await Promise.all(
    [...cards.values()].map((card) =>
      limit(() =>
        splLiveReads.fetchMarketListingsByCard(
          {
            cardDetailId: card.card_detail_id,
            foil: card.foil,
            edition: card.edition,
            type,
            // As in the plans (lib/frontend/land-production-data.ts).
            ...(type === "rent" ? { rentalType: "season" } : { level: 99 }),
          },
          token
        )
      )
    )
  );
  return new Set(pages.flat().map((listing) => listing.market_id));
}

/** The market ids of the cards `player` currently rents. */
export async function findCurrentRentals(player: string): Promise<Set<string>> {
  const token = await playerToken();
  const cards = await splLiveReads.fetchPlayerCardCollection(player, token);
  return new Set(
    cards.flatMap((card) =>
      isRentedByPlayer(card, player) && card.market_id ? [card.market_id] : []
    )
  );
}
