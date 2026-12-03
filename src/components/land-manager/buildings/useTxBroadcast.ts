"use client";

import { invalidatePlayerBrowserCaches } from "@/lib/frontend/browser-cache";
import {
  broadcastOperations,
  KeychainKeyTypes,
} from "@/lib/frontend/splBroadcast";
import { useCallback, useState } from "react";

export interface TxBroadcast {
  busy: boolean;
  /** Waiting for the Keychain popup. */
  signing: boolean;
  error: string | null;
  /** Hive tx ids, listed as soon as Keychain has sent them. */
  txIds: string[];
  /** SPL confirmed every op. */
  confirmed: boolean;
  run: (ops: [string, object][]) => Promise<boolean>;
}

/**
 * Broadcasts ops for a dialog: tx ids are exposed right after sending, and
 * `confirmed` only flips once SPL has the verdict on all ops. Caches are
 * dropped afterwards so the next read is live, even when the run failed.
 */
export function useTxBroadcast(
  player: string,
  keyType: KeychainKeyTypes,
  onConfirmed?: (opTxIds: string[]) => void
): TxBroadcast {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txIds, setTxIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [signing, setSigning] = useState(false);

  const run = useCallback(
    async (ops: [string, object][]) => {
      setBusy(true);
      setSigning(true);
      setError(null);
      setConfirmed(false);
      setTxIds([]);
      try {
        const result = await broadcastOperations(player, ops, keyType, (id) => {
          setSigning(false);
          setTxIds((prev) => [...prev, id]);
        });
        if (!result.success) {
          throw new Error(result.error ?? "Broadcast failed");
        }
        setConfirmed(true);
        onConfirmed?.(result.opTxIds);
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Transaction failed");
        return false;
      } finally {
        invalidatePlayerBrowserCaches(player);
        setSigning(false);
        setBusy(false);
      }
    },
    [player, keyType, onConfirmed]
  );

  return { busy, signing, error, txIds, confirmed, run };
}
