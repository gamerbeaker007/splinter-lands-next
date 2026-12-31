"use client";

import logger from "@/lib/frontend/log/logger.client";
import { KeychainKeyTypes, KeychainSDK } from "keychain-sdk";

/** Signs `message` with the account's posting key; throws a readable error. */
export async function signWithKeychain(
  username: string,
  message: string
): Promise<string> {
  try {
    const win = window as Window & { hive_keychain?: unknown };
    if (!win.hive_keychain) throw new Error("Keychain extension not found");
    const result = await new KeychainSDK(win).signBuffer({
      username: username.toLowerCase(),
      message,
      method: KeychainKeyTypes.posting,
    });
    if (!result?.success) {
      throw new Error("Keychain signature was rejected or failed");
    }
    const signature =
      typeof result.result === "string" ? result.result : result.message || "";
    if (!signature) throw new Error("Keychain returned empty signature");
    return signature;
  } catch (err) {
    let errorMessage = "Unknown Keychain error occurred";
    if (err && typeof err === "object" && "message" in err) {
      errorMessage = `Keychain error: ${err.message}`;
    }
    logger.error("Keychain signing error:", err);
    throw new Error(errorMessage);
  }
}
