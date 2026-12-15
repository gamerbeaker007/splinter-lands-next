import { describe, expect, it } from "vitest";
import { formatInt, formatNumber } from "./formatters";

describe("number formatters", () => {
  it("uses the pinned en-US locale by default", () => {
    expect(formatInt(12_345)).toBe("12,345");
    expect(formatNumber(12_345.678)).toBe("12,345.678");
  });

  it("honors an explicitly requested locale", () => {
    expect(formatNumber(12_345.6, { locale: "de-DE" })).toBe("12.345,6");
  });
});
