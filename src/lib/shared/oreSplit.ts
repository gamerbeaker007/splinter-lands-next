/**
 * How an ore mine's harvest splits into the individual ores.
 *
 * Source: https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/plot-and-resource-management/production-from-worksites/mining-ores
 *
 * Every harvest draws a random split. Each ore's share lies in a range that
 * moves linearly from its baseline (base PP ≈ 0) to its 100k base PP range.
 * The planner uses the minimum case: every ore rarer than Iron at the bottom
 * of its range and Iron taking the rest (capped at its own maximum, any excess
 * going to the next ore). Rarer ores are worth more, so this is the
 * conservative, lowest-value split.
 */

type Range = readonly [min: number, max: number];

/** [baseline range, range at 100k base PP] per ore, most common first. */
export const ORE_SPLIT_RANGES: Record<
  string,
  { baseline: Range; full: Range }
> = {
  IRON: { baseline: [0.7, 0.9], full: [0.5, 0.7] },
  TIN: { baseline: [0.1, 0.25], full: [0.2, 0.35] },
  COPPER: { baseline: [0, 0.1], full: [0.05, 0.15] },
  RHODIUM: { baseline: [0, 0], full: [0.03, 0.1] },
  VANADIUM: { baseline: [0, 0], full: [0.01, 0.03] },
};

/** Base PP at which the ranges reach their 100k values. */
export const ORE_SPLIT_FULL_BASE_PP = 100_000;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Share range of one ore at the given base PP. */
export function oreShareRange(symbol: string, basePP: number): Range {
  const ranges = ORE_SPLIT_RANGES[symbol];
  if (!ranges) return [0, 0];
  const t = Math.min(1, Math.max(0, basePP / ORE_SPLIT_FULL_BASE_PP));
  return [
    lerp(ranges.baseline[0], ranges.full[0], t),
    lerp(ranges.baseline[1], ranges.full[1], t),
  ];
}

/** Minimum-case share of each ore (sums to 1), most common first. */
export function oreSplitMinCase(basePP: number): Record<string, number> {
  const ores = Object.keys(ORE_SPLIT_RANGES);
  const [iron, ...rarer] = ores;
  const ranges = Object.fromEntries(
    ores.map((ore) => [ore, oreShareRange(ore, basePP)])
  );
  const shares: Record<string, number> = Object.fromEntries(
    rarer.map((ore) => [ore, ranges[ore][0]])
  );
  const rest = 1 - rarer.reduce((sum, ore) => sum + shares[ore], 0);
  shares[iron] = Math.min(rest, ranges[iron][1]);

  // Iron capped: the excess goes to the next most common ore that has room.
  let excess = rest - shares[iron];
  for (const ore of rarer) {
    if (excess <= 0) break;
    const room = ranges[ore][1] - shares[ore];
    const add = Math.min(room, excess);
    shares[ore] += add;
    excess -= add;
  }

  return Object.fromEntries(ores.map((ore) => [ore, shares[ore]]));
}
