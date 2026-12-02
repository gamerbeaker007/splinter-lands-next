/**
 * Display groups for resource lists (supply and conversion pages). Symbols
 * keep this order inside their group; anything unlisted goes to "Other".
 */
export const RESOURCE_GROUPS = [
  {
    id: "base",
    label: "Base resources",
    symbols: [
      "GRAIN",
      "WOOD",
      "STONE",
      "ORE",
      "IRON",
      "TIN",
      "COPPER",
      "RHODIUM",
      "VANADIUM",
    ],
  },
  {
    id: "magical",
    label: "Magical resources",
    symbols: [
      "VIRTULIUM",
      "SEED",
      "SPARKSTONE",
      "STORM",
      "SOUL",
      "HELIO",
      "ESSENCE",
      "TRIFOIL",
    ],
  },
  {
    id: "food",
    label: "Elemental food",
    symbols: [
      "LATHEMEAL",
      "BREAD",
      "FROXMASH",
      "STEW",
      "PIE",
      "DREIDAK",
      "KARNMIX",
    ],
  },
  {
    id: "stone",
    label: "Elemental stone",
    symbols: [
      "QUARTZ",
      "LIMESTONE",
      "GRANITE",
      "SANDSTONE",
      "HEMATITE",
      "OBSIDIAN",
      "BASALT",
    ],
  },
  {
    id: "refined",
    label: "Refined resources",
    symbols: ["PLANK", "IBAR", "TBAR", "CBAR", "RBAR", "VBAR"],
  },
] as const;

export type ResourceGroupId = (typeof RESOURCE_GROUPS)[number]["id"] | "other";

export type ResourceGroup<T extends string = string> = {
  id: ResourceGroupId;
  label: string;
  symbols: T[];
};

const OTHER_LABEL = "Other";
const RANK = new Map<string, number>(
  RESOURCE_GROUPS.flatMap((group) => group.symbols).map((symbol, index) => [
    symbol,
    index,
  ])
);

export function resourceGroupOf(symbol: string): ResourceGroupId {
  return (
    RESOURCE_GROUPS.find((group) =>
      (group.symbols as readonly string[]).includes(symbol)
    )?.id ?? "other"
  );
}

/** Sort key: group order, then the order inside the group. */
export function resourceRank(symbol: string): number {
  return RANK.get(symbol) ?? RANK.size;
}

/**
 * Splits symbols into their groups (empty groups left out). Listed symbols
 * follow the group order; "Other" keeps the input order.
 */
export function groupResources<T extends string>(
  symbols: readonly T[]
): ResourceGroup<T>[] {
  const result: ResourceGroup<T>[] = RESOURCE_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    symbols: symbols
      .filter((s) => (group.symbols as readonly string[]).includes(s))
      .sort((a, b) => resourceRank(a) - resourceRank(b)),
  }));
  result.push({
    id: "other",
    label: OTHER_LABEL,
    symbols: symbols.filter((s) => resourceGroupOf(s) === "other"),
  });
  return result.filter((group) => group.symbols.length > 0);
}
