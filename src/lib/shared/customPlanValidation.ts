import {
  computeDecNeededForAddLiquidity,
  computeDecNeededForResource,
  computeSwapAmounts,
  pooledResources,
} from "@/lib/shared/landManagerUtils";
import {
  computePoolHolding,
  floorSharesOut,
  MIN_SHARES_OUT,
  sharesFractionForResource,
} from "@/lib/shared/poolPositionUtils";
import {
  CustomPlanRowDraft,
  CustomPlanRowValidation,
  CustomPlanStatus,
  CustomPlanValidationResult,
} from "@/types/landManager";
import { SplLandPool, SplPlayerPoolPosition } from "@/types/spl/landPools";

/** regionUid -> symbol -> stored balance */
export type RegionBalanceLedger = Map<string, Map<string, number>>;

interface PoolLedgerEntry {
  unlockedResource: number;
  usedFraction: number;
}

/** Smallest transfer, pool or swap SPL accepts; smaller amounts are skipped. */
const MIN_EXECUTABLE_ACTION_AMOUNT = 1;

function emptyRowValidation(
  error: string | null = null
): CustomPlanRowValidation {
  return {
    valid: false,
    skipped: false,
    skipReason: null,
    resolvedAmount: 0,
    estimatedValue: 0,
    currentBalance: 0,
    inputBalance: 0,
    balanceSymbol: "",
    inputAmountAbsolute: 0,
    estimatedOutputSymbol: "",
    estimatedOutputAmount: 0,
    error,
  };
}

function skippedRowValidation(
  reason: string,
  currentBalance: number,
  balanceSymbol: string
): CustomPlanRowValidation {
  return {
    valid: true,
    skipped: true,
    skipReason: reason,
    resolvedAmount: 0,
    estimatedValue: 0,
    currentBalance,
    inputBalance: currentBalance,
    balanceSymbol,
    inputAmountAbsolute: 0,
    estimatedOutputSymbol: "",
    estimatedOutputAmount: 0,
    error: null,
  };
}

export function buildLedger(
  balances: Record<string, Record<string, number>>
): RegionBalanceLedger {
  const ledger: RegionBalanceLedger = new Map();
  for (const [regionUid, symbolMap] of Object.entries(balances)) {
    // Every symbol the region holds: anything with a pool can be moved.
    ledger.set(regionUid, new Map(Object.entries(symbolMap)));
  }
  return ledger;
}

function ledgerGet(
  ledger: RegionBalanceLedger,
  regionUid: string,
  symbol: string
): number {
  return ledger.get(regionUid)?.get(symbol) ?? 0;
}

function ledgerCredit(
  ledger: RegionBalanceLedger,
  regionUid: string,
  symbol: string,
  amount: number
): void {
  if (amount <= 0) return;
  let inner = ledger.get(regionUid);
  if (!inner) {
    inner = new Map<string, number>();
    ledger.set(regionUid, inner);
  }
  const current = inner.get(symbol) ?? 0;
  inner.set(symbol, current + amount);
}

function ledgerDeduct(
  ledger: RegionBalanceLedger,
  regionUid: string,
  symbol: string,
  amount: number
): void {
  const inner = ledger.get(regionUid);
  if (!inner) return;
  const current = inner.get(symbol) ?? 0;
  inner.set(symbol, Math.max(0, current - amount));
}

export function isRowEmpty(draft: CustomPlanRowDraft): boolean {
  return (
    !draft.action_type &&
    !draft.from_region_uid &&
    !draft.to_region_uid &&
    !draft.from_resource &&
    !draft.to_resource &&
    !draft.amount
  );
}

export function isRowComplete(draft: CustomPlanRowDraft): boolean {
  if (!draft.action_type) return false;

  const rawAbs = Number.parseFloat(draft.amount);
  const rawPct = parseInt(draft.amount, 10);
  const hasPositiveAbs = Number.isFinite(rawAbs) && rawAbs > 0;
  const hasPositivePct = Number.isFinite(rawPct) && rawPct > 0;
  const hasPositiveAmount =
    draft.amount_type === "pct" ? hasPositivePct : hasPositiveAbs;

  switch (draft.action_type) {
    case "transfer":
      return !!(
        draft.from_region_uid &&
        draft.to_region_uid &&
        draft.from_resource &&
        hasPositiveAmount &&
        draft.from_region_uid !== draft.to_region_uid
      );
    case "pool":
      return !!(
        draft.from_region_uid &&
        draft.from_resource &&
        hasPositiveAmount
      );
    case "buy":
      return !!(
        draft.to_region_uid &&
        draft.from_resource &&
        hasPositiveAmount &&
        draft.amount_type === "abs"
      );
    case "sell":
      return !!(
        draft.from_region_uid &&
        draft.from_resource &&
        hasPositiveAmount
      );
    case "swap":
      return !!(
        draft.from_region_uid &&
        draft.to_region_uid &&
        draft.from_resource &&
        draft.to_resource &&
        draft.from_resource !== draft.to_resource &&
        hasPositiveAmount
      );
    case "pool_withdraw":
      return !!(
        draft.to_region_uid &&
        draft.from_resource &&
        hasPositiveAmount
      );
    case "stake_dec":
      return !!(draft.to_region_uid && hasPositiveAmount);
    default:
      return false;
  }
}

function parseAndScaleInput(
  draft: CustomPlanRowDraft,
  sourceBalance: number,
  multiplier: number
): number {
  const rawAbs = Number.parseFloat(draft.amount);
  const rawPct = parseInt(draft.amount, 10);

  let baseAmount = rawAbs;
  if (draft.amount_type === "pct") {
    if (!Number.isInteger(rawPct) || rawPct < 1 || rawPct > 100) return 0;
    baseAmount = Math.floor((rawPct / 100) * sourceBalance);
  } else if (!Number.isFinite(rawAbs) || rawAbs <= 0) {
    return 0;
  }

  const scaled = Math.floor(baseAmount * multiplier * 1000) / 1000;
  return scaled;
}

function isPctTooSmall(
  draft: CustomPlanRowDraft,
  sourceBalance: number,
  multiplier: number
): boolean {
  if (draft.amount_type !== "pct") return false;
  const raw = parseInt(draft.amount, 10);
  if (!Number.isFinite(raw) || raw <= 0) return false;
  const pctBase = Math.floor((raw / 100) * sourceBalance);
  return Math.floor(pctBase * multiplier) <= 0;
}

function initPoolLedger(
  pools: SplLandPool[],
  poolPositions: Record<string, SplPlayerPoolPosition>
): Map<string, PoolLedgerEntry> {
  const map = new Map<string, PoolLedgerEntry>();
  const symbols = new Set([
    ...pooledResources(pools),
    ...Object.keys(poolPositions),
  ]);
  for (const symbol of symbols) {
    const holding = computePoolHolding(poolPositions[symbol], pools);
    map.set(symbol, {
      unlockedResource: holding.unlockedResource,
      usedFraction: 0,
    });
  }
  return map;
}

interface ValidatePlanOptions {
  multiplier?: number;
  poolPositions?: Record<string, SplPlayerPoolPosition>;
}

export function validateCustomPlan(
  rows: CustomPlanRowDraft[],
  balances: Record<string, Record<string, number>>,
  decBalance: number,
  pools: SplLandPool[],
  options?: ValidatePlanOptions
): CustomPlanValidationResult {
  const multiplier = options?.multiplier ?? 1;
  const poolPositions = options?.poolPositions ?? {};

  const configuredRows = rows.filter((r) => !isRowEmpty(r));
  const incompleteExists = configuredRows.some((r) => !isRowComplete(r));

  if (configuredRows.length === 0) {
    return {
      rows: rows.map(() => emptyRowValidation()),
      status: "empty",
    };
  }

  if (!Number.isFinite(multiplier) || multiplier <= 0) {
    return {
      rows: rows.map(() =>
        emptyRowValidation("Multiplier must be a positive number")
      ),
      status: "invalid",
    };
  }

  const ledger = buildLedger(balances);
  const poolLedger = initPoolLedger(pools, poolPositions);
  let runningDec = decBalance;

  const results: CustomPlanRowValidation[] = rows.map((draft) => {
    if (isRowEmpty(draft)) return emptyRowValidation();
    if (!isRowComplete(draft)) return emptyRowValidation("Row is incomplete");

    switch (draft.action_type) {
      case "transfer": {
        const current = ledgerGet(
          ledger,
          draft.from_region_uid,
          draft.from_resource
        );
        if (isPctTooSmall(draft, current, multiplier)) {
          return skippedRowValidation(
            `${draft.amount}% of ${draft.from_resource} resolves below 1 and is skipped`,
            current,
            draft.from_resource
          );
        }
        const resolved = parseAndScaleInput(draft, current, multiplier);
        if (resolved > 0 && resolved < MIN_EXECUTABLE_ACTION_AMOUNT) {
          return skippedRowValidation(
            `Resolved ${draft.from_resource} amount ${resolved} is below ${MIN_EXECUTABLE_ACTION_AMOUNT} and is skipped`,
            current,
            draft.from_resource
          );
        }
        if (resolved <= 0)
          return emptyRowValidation("Amount must resolve to at least 1");
        if (resolved > current) {
          const invalid = emptyRowValidation(
            `Insufficient ${draft.from_resource} in source region (need ${resolved}, have ${current})`
          );
          invalid.resolvedAmount = resolved;
          invalid.currentBalance = current;
          invalid.inputBalance = current;
          invalid.balanceSymbol = draft.from_resource;
          invalid.inputAmountAbsolute = resolved;
          invalid.estimatedOutputSymbol = draft.from_resource;
          return invalid;
        }
        const out = computeSwapAmounts(
          pools,
          draft.from_resource,
          draft.from_resource,
          resolved
        ).out_amount_2;
        ledgerDeduct(
          ledger,
          draft.from_region_uid,
          draft.from_resource,
          resolved
        );
        ledgerCredit(ledger, draft.to_region_uid, draft.from_resource, out);
        return {
          valid: true,
          resolvedAmount: resolved,
          estimatedValue: out,
          currentBalance: current,
          inputBalance: current - resolved,
          balanceSymbol: draft.from_resource,
          inputAmountAbsolute: resolved,
          estimatedOutputSymbol: draft.from_resource,
          estimatedOutputAmount: out,
          error: null,
        };
      }

      case "pool": {
        const current = ledgerGet(
          ledger,
          draft.from_region_uid,
          draft.from_resource
        );
        if (isPctTooSmall(draft, current, multiplier)) {
          return skippedRowValidation(
            `${draft.amount}% of ${draft.from_resource} resolves below 1 and is skipped`,
            current,
            draft.from_resource
          );
        }
        const resolved = parseAndScaleInput(draft, current, multiplier);
        if (resolved > 0 && resolved < MIN_EXECUTABLE_ACTION_AMOUNT) {
          return skippedRowValidation(
            `Resolved ${draft.from_resource} amount ${resolved} is below ${MIN_EXECUTABLE_ACTION_AMOUNT} and is skipped`,
            current,
            draft.from_resource
          );
        }
        if (resolved <= 0)
          return emptyRowValidation("Amount must resolve to at least 1");
        if (resolved > current) {
          const invalid = emptyRowValidation(
            `Insufficient ${draft.from_resource} in source region (need ${resolved}, have ${current})`
          );
          invalid.resolvedAmount = resolved;
          invalid.currentBalance = current;
          invalid.inputBalance = current;
          invalid.balanceSymbol = draft.from_resource;
          invalid.inputAmountAbsolute = resolved;
          invalid.estimatedOutputSymbol = "DEC";
          return invalid;
        }

        const decNeeded = computeDecNeededForAddLiquidity(
          pools,
          draft.from_resource,
          resolved
        );
        if (!Number.isFinite(decNeeded))
          return emptyRowValidation("Pool not available for this resource");
        if (decNeeded > runningDec) {
          const invalid = emptyRowValidation(
            `Insufficient DEC (need ~${decNeeded.toFixed(0)}, have ${runningDec.toFixed(0)})`
          );
          invalid.resolvedAmount = resolved;
          invalid.currentBalance = current;
          invalid.inputBalance = current;
          invalid.balanceSymbol = draft.from_resource;
          invalid.inputAmountAbsolute = resolved;
          invalid.estimatedOutputSymbol = "DEC";
          invalid.estimatedOutputAmount = decNeeded;
          invalid.estimatedValue = decNeeded;
          return invalid;
        }

        ledgerDeduct(
          ledger,
          draft.from_region_uid,
          draft.from_resource,
          resolved
        );
        runningDec -= decNeeded;
        return {
          valid: true,
          resolvedAmount: resolved,
          estimatedValue: decNeeded,
          currentBalance: current,
          inputBalance: current - resolved,
          balanceSymbol: draft.from_resource,
          inputAmountAbsolute: resolved,
          estimatedOutputSymbol: "DEC",
          estimatedOutputAmount: decNeeded,
          error: null,
        };
      }

      case "buy": {
        const desiredOut = parseAndScaleInput(draft, 0, multiplier);
        const currentDec = runningDec;
        if (desiredOut <= 0)
          return emptyRowValidation("Amount must resolve to at least 1");

        const decNeeded = computeDecNeededForResource(
          pools,
          draft.from_resource,
          desiredOut
        );
        if (!Number.isFinite(decNeeded))
          return emptyRowValidation("Pool not available for this resource");
        if (decNeeded > currentDec) {
          const invalid = emptyRowValidation(
            `Insufficient DEC (need ~${decNeeded.toFixed(0)}, have ${currentDec.toFixed(0)})`
          );
          invalid.resolvedAmount = desiredOut;
          invalid.currentBalance = currentDec;
          invalid.inputBalance = currentDec;
          invalid.balanceSymbol = "DEC";
          invalid.inputAmountAbsolute = decNeeded;
          invalid.estimatedOutputSymbol = draft.from_resource;
          invalid.estimatedOutputAmount = desiredOut;
          invalid.estimatedValue = decNeeded;
          return invalid;
        }

        runningDec -= decNeeded;
        return {
          valid: true,
          resolvedAmount: desiredOut,
          estimatedValue: decNeeded,
          currentBalance: currentDec,
          inputBalance: currentDec - decNeeded,
          balanceSymbol: "DEC",
          inputAmountAbsolute: decNeeded,
          estimatedOutputSymbol: draft.from_resource,
          estimatedOutputAmount: desiredOut,
          error: null,
        };
      }

      case "sell": {
        const current = ledgerGet(
          ledger,
          draft.from_region_uid,
          draft.from_resource
        );
        if (isPctTooSmall(draft, current, multiplier)) {
          return skippedRowValidation(
            `${draft.amount}% of ${draft.from_resource} resolves below 1 and is skipped`,
            current,
            draft.from_resource
          );
        }
        const resolved = parseAndScaleInput(draft, current, multiplier);
        if (resolved <= 0)
          return emptyRowValidation("Amount must resolve to at least 1");
        if (resolved > current) {
          const invalid = emptyRowValidation(
            `Insufficient ${draft.from_resource} (need ${resolved}, have ${current})`
          );
          invalid.resolvedAmount = resolved;
          invalid.currentBalance = current;
          invalid.inputBalance = current;
          invalid.balanceSymbol = draft.from_resource;
          invalid.inputAmountAbsolute = resolved;
          invalid.estimatedOutputSymbol = "DEC";
          return invalid;
        }

        const decOut = computeSwapAmounts(
          pools,
          draft.from_resource,
          "DEC",
          resolved
        ).out_amount_2;
        ledgerDeduct(
          ledger,
          draft.from_region_uid,
          draft.from_resource,
          resolved
        );
        runningDec += decOut;
        return {
          valid: true,
          resolvedAmount: resolved,
          estimatedValue: decOut,
          currentBalance: current,
          inputBalance: current - resolved,
          balanceSymbol: draft.from_resource,
          inputAmountAbsolute: resolved,
          estimatedOutputSymbol: "DEC",
          estimatedOutputAmount: decOut,
          error: null,
        };
      }

      case "swap": {
        const current = ledgerGet(
          ledger,
          draft.from_region_uid,
          draft.from_resource
        );
        if (isPctTooSmall(draft, current, multiplier)) {
          return skippedRowValidation(
            `${draft.amount}% of ${draft.from_resource} resolves below 1 and is skipped`,
            current,
            draft.from_resource
          );
        }
        const resolved = parseAndScaleInput(draft, current, multiplier);
        if (resolved > 0 && resolved < MIN_EXECUTABLE_ACTION_AMOUNT) {
          return skippedRowValidation(
            `Resolved ${draft.from_resource} amount ${resolved} is below ${MIN_EXECUTABLE_ACTION_AMOUNT} and is skipped`,
            current,
            draft.from_resource
          );
        }
        if (resolved <= 0)
          return emptyRowValidation("Amount must resolve to at least 1");
        if (resolved > current) {
          const invalid = emptyRowValidation(
            `Insufficient ${draft.from_resource} (need ${resolved}, have ${current})`
          );
          invalid.resolvedAmount = resolved;
          invalid.currentBalance = current;
          invalid.inputBalance = current;
          invalid.balanceSymbol = draft.from_resource;
          invalid.inputAmountAbsolute = resolved;
          invalid.estimatedOutputSymbol = draft.to_resource;
          return invalid;
        }

        const swap = computeSwapAmounts(
          pools,
          draft.from_resource,
          draft.to_resource,
          resolved
        );
        ledgerDeduct(
          ledger,
          draft.from_region_uid,
          draft.from_resource,
          resolved
        );
        ledgerCredit(
          ledger,
          draft.to_region_uid,
          draft.to_resource,
          swap.out_amount_2
        );
        return {
          valid: true,
          resolvedAmount: resolved,
          estimatedValue: swap.out_amount_2,
          currentBalance: current,
          inputBalance: current - resolved,
          balanceSymbol: draft.from_resource,
          inputAmountAbsolute: resolved,
          estimatedOutputSymbol: draft.to_resource,
          estimatedOutputAmount: swap.out_amount_2,
          error: null,
        };
      }

      case "pool_withdraw": {
        const symbol = draft.from_resource;
        const entry = poolLedger.get(symbol) ?? {
          unlockedResource: 0,
          usedFraction: 0,
        };
        const holding = computePoolHolding(poolPositions[symbol], pools);
        const regionBalance = ledgerGet(ledger, draft.to_region_uid, symbol);
        const poolBalance = entry.unlockedResource;
        if (isPctTooSmall(draft, poolBalance, multiplier)) {
          return skippedRowValidation(
            `${draft.amount}% of unlocked ${symbol} resolves below 1 and is skipped`,
            regionBalance,
            symbol
          );
        }
        const resolved = parseAndScaleInput(draft, poolBalance, multiplier);
        if (resolved <= 0)
          return emptyRowValidation("Amount must resolve to at least 1");
        if (resolved > poolBalance) {
          const invalid = emptyRowValidation(
            `Insufficient unlocked ${symbol} in pool position (need ${resolved}, have ${poolBalance.toFixed(3)})`
          );
          invalid.resolvedAmount = resolved;
          invalid.currentBalance = regionBalance;
          invalid.inputBalance = regionBalance;
          invalid.balanceSymbol = symbol;
          invalid.inputAmountAbsolute = resolved;
          invalid.estimatedOutputSymbol = symbol;
          return invalid;
        }

        const fraction = sharesFractionForResource(
          holding,
          resolved,
          entry.usedFraction
        );
        if (fraction <= 0) {
          return emptyRowValidation(
            "No unlocked pool shares available to withdraw"
          );
        }
        // Truncated to the precision the chain reads — see floorSharesOut.
        const sharesOut = floorSharesOut(fraction);
        if (sharesOut < MIN_SHARES_OUT) {
          return emptyRowValidation(
            `Withdrawal too small for chain precision (minimum is ${MIN_SHARES_OUT * 100}% of the position)`
          );
        }

        const resourceOut = holding.resource * sharesOut;
        const decOut = holding.dec * sharesOut;
        poolLedger.set(symbol, {
          unlockedResource: Math.max(0, poolBalance - resourceOut),
          usedFraction: entry.usedFraction + sharesOut,
        });
        ledgerCredit(ledger, draft.to_region_uid, symbol, resourceOut);
        runningDec += decOut;

        return {
          valid: true,
          resolvedAmount: resolved,
          estimatedValue: resourceOut,
          currentBalance: regionBalance,
          inputBalance: regionBalance + resourceOut,
          balanceSymbol: symbol,
          inputAmountAbsolute: resolved,
          estimatedOutputSymbol: symbol,
          estimatedOutputAmount: resourceOut,
          estimatedOutputSymbol2: "DEC",
          estimatedOutputAmount2: decOut,
          poolSharesOut: sharesOut,
          error: null,
        };
      }

      case "stake_dec": {
        const currentDec = runningDec;
        const walletDec = decBalance;
        if (isPctTooSmall(draft, walletDec, multiplier)) {
          return skippedRowValidation(
            `${draft.amount}% of wallet DEC resolves below 1 and is skipped`,
            currentDec,
            "DEC"
          );
        }

        const resolved = parseAndScaleInput(draft, walletDec, multiplier);
        if (resolved <= 0)
          return emptyRowValidation("Amount must resolve to at least 1");
        if (resolved > currentDec) {
          const invalid = emptyRowValidation(
            `Insufficient DEC (need ${resolved}, have ${currentDec.toFixed(0)})`
          );
          invalid.resolvedAmount = resolved;
          invalid.currentBalance = currentDec;
          invalid.inputBalance = currentDec;
          invalid.balanceSymbol = "DEC";
          invalid.inputAmountAbsolute = resolved;
          invalid.estimatedOutputSymbol = "DEC";
          invalid.estimatedOutputAmount = resolved;
          invalid.estimatedValue = resolved;
          return invalid;
        }

        runningDec -= resolved;
        return {
          valid: true,
          resolvedAmount: resolved,
          estimatedValue: resolved,
          currentBalance: currentDec,
          inputBalance: currentDec - resolved,
          balanceSymbol: "DEC",
          inputAmountAbsolute: resolved,
          estimatedOutputSymbol: "DEC",
          estimatedOutputAmount: resolved,
          error: null,
        };
      }

      default:
        return emptyRowValidation("Unknown action type");
    }
  });

  const configuredResults = results.filter((_, i) => !isRowEmpty(rows[i]));
  let status: CustomPlanStatus;
  if (configuredResults.length === 0) status = "empty";
  else if (incompleteExists) status = "incomplete";
  else if (configuredResults.every((r) => r.valid)) status = "valid";
  else status = "invalid";

  return { rows: results, status };
}
