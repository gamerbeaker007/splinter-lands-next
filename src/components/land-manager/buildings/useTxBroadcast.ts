"use client";

import { invalidatePlayerBrowserCaches } from "@/lib/frontend/browser-cache";
import {
  broadcastOperations,
  type BroadcastResult,
  keyTypeForOps,
} from "@/lib/frontend/splBroadcast";
import { useCallback, useState } from "react";

export interface TxBroadcast {
  busy: boolean;
  error: string | null;
  /** The finished run; live progress is in `useBroadcastProgress`. */
  result: BroadcastResult | null;
  /** SPL confirmed every op. */
  confirmed: boolean;
  run: (ops: [string, object][]) => Promise<boolean>;
}

/**
 * Sends a dialog's ops right away (no plan preview, unlike the harvest bulk
 * actions) and keeps the outcome for `TxStatus`. Progress while it runs
 * (Keychain, inclusion, SPL's verdict, tx ids) lives in the tab-wide
 * `broadcastProgress` state, like every other broadcast. Caches are dropped
 * once the run ends (also when it failed), before `onConfirmed`. The Hive key
 * follows from the ops (`keyTypeForOps`), so a dialog can't pick the wrong one.
 */
export function useTxBroadcast(
  player: string,
  onConfirmed?: (opTxIds: string[]) => void
): TxBroadcast {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BroadcastResult | null>(null);

  const run = useCallback(
    async (ops: [string, object][]) => {
      setBusy(true);
      setError(null);
      setResult(null);
      try {
        // Caches go before `onConfirmed`, whose refetch must read live data.
        const res = await broadcastOperations(
          player,
          ops,
          keyTypeForOps(ops)
        ).finally(() => invalidatePlayerBrowserCaches(player));
        setResult(res);
        if (!res.success) throw new Error(res.error ?? "Broadcast failed");
        onConfirmed?.(res.opTxIds);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Transaction failed");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [player, onConfirmed]
  );

  return {
    busy,
    error,
    result,
    confirmed: result?.success ?? false,
    run,
  };
}
