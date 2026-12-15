/**
 * A region to pick in a filter (150 on Praetoria). Built on the server from
 * the DB deeds (`getRegionOptions`) and passed down as props.
 */
export interface RegionOption {
  /** e.g. "PR-PNW-4". */
  uid: string;
  number: number;
  /** e.g. "Viritas". */
  name: string;
}

/**
 * Regions matching what was typed: a bare number is the region number (so
 * `70` is region 70, not 7, 17, 70-79, ...), anything else matches the uid
 * or the name, case-insensitive.
 */
export function matchRegionOptions(
  options: RegionOption[],
  input: string
): RegionOption[] {
  const text = input.trim().toLowerCase();
  if (!text) return options;
  if (/^\d+$/.test(text)) {
    const number = Number(text);
    return options.filter((option) => option.number === number);
  }
  return options.filter(
    (option) =>
      option.uid.toLowerCase().includes(text) ||
      option.name.toLowerCase().includes(text)
  );
}

/** The region a URL value (`70` or `PR-PNW-4`) refers to, if any. */
export function findRegionOption(
  options: RegionOption[],
  value: string | null | undefined
): RegionOption | null {
  if (!value) return null;
  const text = value.trim();
  if (/^\d+$/.test(text)) {
    return options.find((option) => option.number === Number(text)) ?? null;
  }
  const upper = text.toUpperCase();
  return options.find((option) => option.uid.toUpperCase() === upper) ?? null;
}

/** "70 · PR-XYZ-70 · Name" for a picker. */
export function regionOptionLabel(option: RegionOption): string {
  return `${option.number} · ${option.uid}${option.name ? ` · ${option.name}` : ""}`;
}

/** Distinct regions of a set of deeds, by region number. */
export function regionOptionsFromDeeds(
  deeds: {
    region_uid: string | null;
    region_number: number | null;
    region_name: string | null;
  }[]
): RegionOption[] {
  const byNumber = new Map<number, RegionOption>();
  for (const deed of deeds) {
    if (!deed.region_uid || deed.region_number == null) continue;
    if (byNumber.has(deed.region_number)) continue;
    byNumber.set(deed.region_number, {
      uid: deed.region_uid,
      number: deed.region_number,
      name: deed.region_name ?? "",
    });
  }
  return [...byNumber.values()].sort((a, b) => a.number - b.number);
}
