import { formatInt } from "@/lib/formatters";

/**
 * The checks SPL's building settings screen runs before it sends
 * `sm_set_building_props` (QA bundle `BuildingSettings-*.js`). SPL's chain
 * rejects values outside them with a bare "An error occurred setting
 * building properties" (e.g. 20,000 max hours), so they are checked here first.
 */

export const BUILDING_RENT_PERCENT_MAX = 50;
export const BUILDING_ITEMS_MIN = 1;
export const BUILDING_ITEMS_MAX = 100_000;
export const BUILDING_HOURS_MIN = 24;
/** One year. */
export const BUILDING_HOURS_MAX = 8760;

/** Form defaults for a building that has no settings yet. */
export const BUILDING_RENT_PERCENT_DEFAULT = 5;
export const BUILDING_HOURS_DEFAULT = 720;

export interface BuildingSettingsInput {
  isRentable: boolean;
  /** In percent (5 = 5%), one decimal. */
  rentPercent: number;
  minItems: number;
  maxItems: number;
  maxHours: number;
}

const ITEMS_RANGE = `${formatInt(BUILDING_ITEMS_MIN)} and ${formatInt(BUILDING_ITEMS_MAX)}`;

const inRange = (value: number, min: number, max: number) =>
  Number.isFinite(value) && value >= min && value <= max;

/** Why SPL would refuse these settings; empty when it accepts them. */
export function buildingSettingsIssues(input: BuildingSettingsInput): string[] {
  const issues: string[] = [];
  const rent = Number(input.rentPercent.toFixed(1));
  if (!inRange(rent, 0, BUILDING_RENT_PERCENT_MAX)) {
    issues.push(`Rent must be between 0 and ${BUILDING_RENT_PERCENT_MAX}%.`);
  }
  if (!inRange(input.maxItems, BUILDING_ITEMS_MIN, BUILDING_ITEMS_MAX)) {
    issues.push(`Max items must be between ${ITEMS_RANGE}.`);
  }
  if (!inRange(input.minItems, BUILDING_ITEMS_MIN, BUILDING_ITEMS_MAX)) {
    issues.push(`Min items must be between ${ITEMS_RANGE}.`);
  }
  if (input.minItems > input.maxItems) {
    issues.push("Min items can't be greater than max items.");
  }
  if (!inRange(input.maxHours, BUILDING_HOURS_MIN, BUILDING_HOURS_MAX)) {
    issues.push(
      `Max work order hours must be between ${BUILDING_HOURS_MIN} and ${formatInt(BUILDING_HOURS_MAX)} (one year).`
    );
  }
  return issues;
}

/** SPL's warning (not an error): rentable for free earns no rent. */
export function buildingSettingsWarning(
  input: BuildingSettingsInput
): string | null {
  return input.isRentable && Number(input.rentPercent.toFixed(1)) === 0
    ? "With 0% rent, other players can place work orders in your building for free and you earn no rent."
    : null;
}
