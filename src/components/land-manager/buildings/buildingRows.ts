import {
  buildingDefinitions,
  buildingImageSrc,
} from "@/lib/shared/buildings/building-data";
import { openOrdersOnPlot } from "@/lib/shared/buildings/work-order-estimate";
import type { DeedComplete } from "@/types/deed";
import type { SplBuildingWorkOrder } from "@/types/spl/buildingWorkOrders";

export interface BuildingRow {
  deed: DeedComplete;
  plotId: number;
  /** SPL `building_type` shorthand ("mill", "furnace", ...). */
  shorthand: string;
  name: string;
  image: string | null;
  level: number;
  regionUid: string;
  regionNumber: number;
  tractNumber: number;
  plotNumber: number;
  /** The plot's PP per hour, which is how fast a work order runs. */
  ppPerHour: number;
  /** Outputs a mill or furnace is built for; empty when unrestricted. */
  specializations: string[];
  openOrders: SplBuildingWorkOrder[];
  /** When the last queued order ends; null when the queue is empty. */
  queueEndsAtMs: number | null;
}

const definitionByShorthand = new Map<
  string,
  (typeof buildingDefinitions)[number]
>(buildingDefinitions.map((definition) => [definition.shorthand, definition]));

/** SPL sends one symbol (furnace) or a list (mill); none for other buildings. */
function specializationsOf(deed: DeedComplete): string[] {
  const value = (
    deed.buildingDetail as { specializations?: string[] | string | null } | null
  )?.specializations;
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

export function toBuildingRow(
  deed: DeedComplete,
  orders: SplBuildingWorkOrder[],
  nowMs: number
): BuildingRow {
  const shorthand = deed.buildingDetail?.building_type ?? "";
  const definition = definitionByShorthand.get(shorthand);
  const openOrders = openOrdersOnPlot(orders, deed.plot_id, nowMs);
  const ends = openOrders.map((order) => new Date(order.end_date).getTime());
  return {
    deed,
    plotId: deed.plot_id,
    shorthand,
    name: definition?.name ?? shorthand,
    image: definition ? buildingImageSrc(definition.image) : null,
    level: deed.buildingDetail?.building_level ?? 1,
    regionUid: deed.region_uid,
    regionNumber: deed.region_number,
    tractNumber: deed.tract_number,
    plotNumber: deed.plot_number,
    ppPerHour: deed.stakingDetail?.total_work_per_hour ?? 0,
    specializations: specializationsOf(deed),
    openOrders,
    queueEndsAtMs: ends.length > 0 ? Math.max(...ends) : null,
  };
}

/** Rows of the selected building types; none selected means all. */
export function filterBuildingRows(
  rows: BuildingRow[],
  selected: ReadonlySet<string>
): BuildingRow[] {
  return selected.size === 0
    ? rows
    : rows.filter((row) => selected.has(row.shorthand));
}
