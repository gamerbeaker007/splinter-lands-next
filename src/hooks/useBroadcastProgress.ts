"use client";

import {
  getBroadcastRun,
  subscribeBroadcastRun,
  type BroadcastRunState,
} from "@/lib/frontend/broadcastProgress";
import { useSyncExternalStore } from "react";

/** The broadcast run active in this tab, or null (see broadcastProgress.ts). */
export function useBroadcastProgress(): BroadcastRunState | null {
  return useSyncExternalStore(
    subscribeBroadcastRun,
    getBroadcastRun,
    () => null
  );
}

/**
 * Whether any broadcast runs in this tab, to lock a page's actions. Unlike
 * `useBroadcastProgress` it doesn't re-render on every progress step.
 */
export function useIsBroadcasting(): boolean {
  return useSyncExternalStore(
    subscribeBroadcastRun,
    () => getBroadcastRun() !== null,
    () => false
  );
}
