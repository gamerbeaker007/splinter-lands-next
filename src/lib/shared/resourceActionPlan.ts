import {
  computeDecNeededForAddLiquidity,
  computeDecNeededForResource,
  computeSwapAmounts,
} from "@/lib/shared/landManagerUtils";
import {
  buildAddLiquidityOp,
  buildBuyWithDecOp,
  buildRemoveLiquidityOp,
  buildSellResourceForDecOp,
  buildSwapTokensOp,
} from "@/lib/shared/operations/opBuilders";
import {
  computePoolHolding,
  floorSharesOut,
  MIN_SHARES_OUT,
} from "@/lib/shared/poolPositionUtils";
import type { CustomPlanActionType } from "@/types/landManager";
import type { SplLandPool, SplPlayerPoolPosition } from "@/types/spl/landPools";

export type ResourceAction = Exclude<CustomPlanActionType, "stake_dec">;

export interface ResourceActionInput {
  username: string;
  action: ResourceAction;
  symbol: string;
  fromRegion: string;
  toRegion: string;
  toResource: string;
  /** Resource amount; for a pool withdrawal the percentage of the position. */
  amount: number;
  balances: Record<string, Record<string, number>>;
  pools: SplLandPool[];
  dec: number;
  positions: Record<string, SplPlayerPoolPosition>;
  /** Wallet-level pool deposits such as vouchers. */
  walletBalances?: Record<string, number>;
}

export type ResourceActionPlan =
  | { error: string }
  | {
      op: [string, object];
      /** What the action pays or yields. */
      outputs: { symbol: string; amount: number }[];
      /** The balance of the one region the action changes. */
      region: { uid: string; symbol: string; before: number; after: number };
    };

/** One action on one resource: its op plus the expected result to preview. */
export function planResourceAction(i: ResourceActionInput): ResourceActionPlan {
  const { username, symbol, amount, pools } = i;
  const bal = (uid: string, sym: string) => i.balances[uid]?.[sym] ?? 0;
  const region = (uid: string, sym: string, change: number) => ({
    uid,
    symbol: sym,
    before: bal(uid, sym),
    after: bal(uid, sym) + change,
  });
  const lacking = (have: number, what = symbol) =>
    amount > have ? `Insufficient ${what} (have ${have})` : null;
  const needDec = (dec: number) =>
    !Number.isFinite(dec)
      ? "Pool not available for this resource"
      : dec > i.dec
        ? `Insufficient DEC (need ~${dec.toFixed(0)}, have ${i.dec.toFixed(0)})`
        : null;

  switch (i.action) {
    case "buy": {
      const dec = computeDecNeededForResource(pools, symbol, amount);
      const error = needDec(dec);
      if (error) return { error };
      return {
        op: buildBuyWithDecOp(username, i.toRegion, dec, 0, symbol),
        outputs: [{ symbol: "DEC", amount: dec }],
        region: region(i.toRegion, symbol, amount),
      };
    }

    case "sell": {
      const error = lacking(bal(i.fromRegion, symbol));
      if (error) return { error };
      const out = computeSwapAmounts(pools, symbol, "DEC", amount);
      return {
        op: buildSellResourceForDecOp(
          username,
          i.fromRegion,
          amount,
          0,
          symbol
        ),
        outputs: [{ symbol: "DEC", amount: out.out_amount_2 }],
        region: region(i.fromRegion, symbol, -amount),
      };
    }

    case "swap":
    case "transfer": {
      const error = lacking(bal(i.fromRegion, symbol));
      if (error) return { error };
      const toSymbol = i.action === "swap" ? i.toResource : symbol;
      const out = computeSwapAmounts(pools, symbol, toSymbol, amount);
      return {
        op: buildSwapTokensOp({
          username,
          fromRegionUid: i.fromRegion,
          toRegionUid: i.toRegion,
          fromSymbol: symbol,
          toSymbol,
          inAmount: amount,
          outAmount1: i.action === "swap" ? out.out_amount_1 : 0,
          outAmount2: out.out_amount_2,
        }),
        outputs: [{ symbol: toSymbol, amount: out.out_amount_2 }],
        region: region(i.toRegion, toSymbol, out.out_amount_2),
      };
    }

    case "pool": {
      const available =
        symbol === "VOUCHER"
          ? (i.walletBalances?.[symbol] ?? 0)
          : bal(i.fromRegion, symbol);
      const error = lacking(available);
      if (error) return { error };
      const dec = computeDecNeededForAddLiquidity(pools, symbol, amount);
      const decError = needDec(dec);
      if (decError) return { error: decError };
      const regionUid = symbol === "VOUCHER" ? "" : i.fromRegion;
      return {
        op: buildAddLiquidityOp(username, regionUid, symbol, amount, dec),
        outputs: [{ symbol: "DEC", amount: dec }],
        region: region(regionUid, symbol, -amount),
      };
    }

    case "pool_withdraw": {
      const holding = computePoolHolding(i.positions[symbol], pools);
      const sharesOut = floorSharesOut(
        Math.min(amount / 100, holding.unlockedFraction)
      );
      if (sharesOut < MIN_SHARES_OUT)
        return { error: "No unlocked pool shares to withdraw" };
      const resourceOut = holding.resource * sharesOut;
      const regionUid = symbol === "VOUCHER" ? "" : i.toRegion;
      return {
        op: buildRemoveLiquidityOp(username, regionUid, symbol, sharesOut),
        outputs: [
          { symbol, amount: resourceOut },
          { symbol: "DEC", amount: holding.dec * sharesOut },
        ],
        region: region(regionUid, symbol, resourceOut),
      };
    }
  }
}
