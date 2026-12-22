import { toRomanNumeral } from "@/lib/shared/romanNumeral";
import { expect, it } from "vitest";

it("writes levels as Roman numerals", () => {
  expect([1, 2, 3, 4, 5, 6, 9, 10, 14].map(toRomanNumeral)).toEqual([
    "I",
    "II",
    "III",
    "IV",
    "V",
    "VI",
    "IX",
    "X",
    "XIV",
  ]);
});
