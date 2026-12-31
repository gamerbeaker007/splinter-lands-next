import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { AccountGroup, MAX_ALT_ACCOUNTS } from "@/types/accountSettings";

export type AccountGroupResult =
  | { group: AccountGroup; error?: undefined }
  | { group?: undefined; error: string };

/** Any constant: serializes changes to alt accounts (see `withAltAccountLock`). */
const ALT_ACCOUNT_LOCK_ID = 7262001;

/**
 * "An account belongs to at most one main account" spans rows, so no unique
 * index can enforce it. One lock for all changes does; they are rare.
 */
function withAltAccountLock<T>(
  change: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ALT_ACCOUNT_LOCK_ID}::bigint)`;
    return change(tx);
  });
}

/** The group `player` belongs to, as main account or as an alt account. */
export async function getAccountGroup(player: string): Promise<AccountGroup> {
  const rows = await prisma.accountSettings.findMany({
    where: { OR: [{ player }, { alt_accounts: { has: player } }] },
    select: { player: true, alt_accounts: true },
  });
  const row = rows.find((r) => r.alt_accounts.includes(player)) ?? rows[0];
  return row
    ? { main: row.player, alts: row.alt_accounts }
    : { main: player, alts: [] };
}

/** Links `alt` to `main`. The caller has verified ownership of both. */
export async function linkAltAccount(
  main: string,
  alt: string
): Promise<AccountGroupResult> {
  if (main === alt) return { error: `@${alt} is your main account` };

  return withAltAccountLock(async (tx) => {
    const rows = await tx.accountSettings.findMany({
      where: {
        OR: [
          { player: { in: [main, alt] } },
          { alt_accounts: { hasSome: [main, alt] } },
        ],
      },
      select: { player: true, alt_accounts: true },
    });

    if (rows.some((r) => r.alt_accounts.includes(main))) {
      return { error: "Only the main account can add alt accounts" };
    }
    const altOwner = rows.find((r) => r.alt_accounts.includes(alt));
    if (altOwner) {
      return {
        error:
          altOwner.player === main
            ? `@${alt} is already one of your alt accounts`
            : `@${alt} is already linked to another main account`,
      };
    }
    if (rows.some((r) => r.player === alt && r.alt_accounts.length > 0)) {
      return { error: `@${alt} is a main account with its own alt accounts` };
    }

    const current = rows.find((r) => r.player === main)?.alt_accounts ?? [];
    if (current.length >= MAX_ALT_ACCOUNTS) {
      return { error: `You can add at most ${MAX_ALT_ACCOUNTS} alt accounts` };
    }

    const alts = [...current, alt];
    await tx.accountSettings.upsert({
      where: { player: main },
      create: { player: main, alt_accounts: alts },
      update: { alt_accounts: alts },
    });
    return { group: { main, alts } };
  });
}

/** Removes `alt` from its group. Allowed for its main account and for itself. */
export async function unlinkAltAccount(
  player: string,
  alt: string
): Promise<{ error?: string }> {
  return withAltAccountLock(async (tx) => {
    const row = await tx.accountSettings.findFirst({
      where: { alt_accounts: { has: alt } },
      select: { player: true, alt_accounts: true },
    });
    if (!row || (player !== row.player && player !== alt)) {
      return { error: `@${alt} is not one of your alt accounts` };
    }
    await tx.accountSettings.update({
      where: { player: row.player },
      data: { alt_accounts: row.alt_accounts.filter((a) => a !== alt) },
    });
    return {};
  });
}
