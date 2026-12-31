"use client";

import { signWithKeychain } from "@/lib/frontend/keychainSign";
import {
  onBehalfMessage,
  type OnBehalfAction,
  type OnBehalfApproval,
  type OnBehalfItem,
} from "@/lib/shared/onBehalfApproval";

/** Has the player approve one rent, renewal or purchase in Keychain. */
export async function signOnBehalf(
  account: string,
  action: OnBehalfAction,
  items: OnBehalfItem[]
): Promise<OnBehalfApproval> {
  const issuedAt = Date.now();
  const message = await onBehalfMessage(account, action, items, issuedAt);
  return { issuedAt, signature: await signWithKeychain(account, message) };
}
