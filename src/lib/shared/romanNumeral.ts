const NUMERALS: [number, string][] = [
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

/** Small whole numbers (levels) as a Roman numeral: 3 → "III". */
export function toRomanNumeral(value: number): string {
  let left = Math.floor(value);
  let out = "";
  for (const [size, numeral] of NUMERALS) {
    while (left >= size) {
      out += numeral;
      left -= size;
    }
  }
  return out;
}
