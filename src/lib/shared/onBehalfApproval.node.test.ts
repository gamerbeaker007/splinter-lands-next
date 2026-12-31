import { onBehalfMessage } from "@/lib/shared/onBehalfApproval";
import { describe, expect, it } from "vitest";

describe("onBehalfMessage", () => {
  it.each(["rent", "renew", "buy"] as const)(
    "is one line for %s: the Keychain phone app can't sign line breaks",
    async (action) => {
      const message = await onBehalfMessage(
        "Alice",
        action,
        [{ market_id: "abc-0", price_dec: 12.5 }, { market_id: "abc-1" }],
        1767190000000
      );
      expect(message).not.toMatch(/[\r\n\u2028\u2029]/);
      expect(message).toContain(`${action} 2 cards`);
      expect(message).toContain("Account: @alice");
    }
  );
});
