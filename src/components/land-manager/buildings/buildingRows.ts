import { formatPlotLabel } from "@/lib/shared/plotLabel";
import {
  type AffinityId,
  affinityOfTerrain,
  buildingDefinitions,
  buildingImageSrc,
} from "@/lib/shared/buildings/building-data";
import {
  buildingConstructionEndMs,
  isBuildingUnderConstruction,
} from "@/lib/shared/buildings/building-staking-rules";
import {
  isOrderFinished,
  orderDurationHours,
  WORK_ORDER_TIME_CRYSTAL_PP,
  workOrderFoodDiscount,
  type WorkOrderLimits,
} from "@/lib/shared/buildings/work-order-estimate";
import { TAX_RATE } from "@/lib/shared/statics";
import type { RegionOption } from "@/lib/shared/regions/regionOptions";
import type { DeedComplete } from "@/types/deed";
import type { SplBuildingConstruction } from "@/types/spl/buildingConstruction";
import type { SplDeed } from "@/types/spl/deeds";
import type {
  SplBuildingCandidate,
  SplBuildingPlotOrder,
  SplBuildingWorkOrder,
  SplCurrentBuilding,
} from "@/types/spl/buildingWorkOrders";

/**
 * One building in the Buildings table, whichever way it was found: one of the
 * player's own deeds, SPL's candidate search for an item, or a plot where the
 * player has an order running. Queue and settings always come from the
 * plot's own read (`/land/buildings/plot/:id`).
 */
export interface BuildingRow {
  plotId: number;
  /** The player's own deed (configure panel, base PP); null for others' buildings. */
  deed: DeedComplete | null;
  owner: string;
  isOwn: boolean;
  /** SPL `building_type` shorthand ("mill", "furnace", ...). */
  shorthand: string;
  name: string;
  image: string | null;
  level: number;
  /** Deed type; decides the recipes. */
  biome: string | null;
  regionUid: string;
  regionNumber: number;
  tractNumber: number;
  plotNumber: number;
  /** "W-095-07-100" (`formatPlotLabel`). */
  plotLabel: string;
  taxRate: number;
  /** PP per hour the building works its queue with. */
  ppPerHour: number;
  /**
   * How fast it finishes an order: PP per hour ÷ (1 − the level's PP
   * discount), in recipe PP per hour. Higher is faster; compares buildings.
   */
  speed: number;
  /** Fraction off an order's PP at this level (0.1 = 10%). */
  ppDiscount: number;
  /** Food discount of the workers (negative = less food); null when unknown. */
  foodDiscount: number | null;
  /** PP one Time Crystal pays on a work order. */
  timeCrystalPp: number;
  /** Outputs a mill or furnace is built for; empty when unrestricted. */
  specializations: string[];
  /** Settings and queue from SPL; null when the plot couldn't be read. */
  settings: SplCurrentBuilding | null;
  /** Every order in the queue (renters' too), in queue order. */
  queue: SplBuildingPlotOrder[];
  /** Done, waiting to be claimed (they still take a queue spot). */
  finishedOrders: SplBuildingPlotOrder[];
  /** The player's own orders that are not done yet (can be sped up). */
  ownOpenOrders: SplBuildingPlotOrder[];
  /** When the last queued order ends; null when nothing is running. */
  queueEndsAtMs: number | null;
  /** Own buildings only: base PP of the workers and what the building may use. */
  basePp: number | null;
  basePpCap: number | null;
  foremanCap: number | null;
  /** Item search only: when SPL expects an order of the searched quantity done. */
  orderReadyMs: number | null;
  /** Building construction state; null means the building is fully active. */
  constructionState: "building" | "readyToFeed" | null;
  /** Active construction only: when SPL expects the build to finish. */
  constructionEndsAtMs: number | null;
  /** SPL construction requirements and progress for Time Crystal acceleration. */
  construction: SplBuildingConstruction | null;
}

export interface MyQueueOrderRow {
  building: BuildingRow;
  order: SplBuildingPlotOrder;
}

export type MyQueueSortKey =
  | "item"
  | "duration"
  | "left"
  | "ordered"
  | "received"
  | "payable"
  | "building";

export interface MyQueueSort {
  key: MyQueueSortKey;
  dir: "asc" | "desc";
}

/** Compares sort values; missing ones go last whichever the direction. */
function compareSortValues(
  a: number | string | null,
  b: number | string | null,
  dir: "asc" | "desc"
): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  const sign = dir === "asc" ? 1 : -1;
  if (typeof a === "string" || typeof b === "string") {
    return sign * String(a).localeCompare(String(b));
  }
  return sign * (a - b);
}

/** One row per order placed by the player, with its assigned building. */
export function myQueueOrders(
  rows: BuildingRow[],
  player: string
): MyQueueOrderRow[] {
  const username = player.toLowerCase();
  return rows.flatMap((building) =>
    building.queue
      .filter((order) => order.player.toLowerCase() === username)
      .map((order) => ({ building, order }))
  );
}

function myQueueSortValue(
  row: MyQueueOrderRow,
  key: MyQueueSortKey
): number | string {
  const { building, order } = row;
  switch (key) {
    case "item":
      return order.item_symbol;
    case "duration":
      return orderDurationHours(order);
    case "left":
      return Date.parse(order.end_date);
    case "ordered":
      return order.total_quantity;
    case "received":
      return order.player_quantity;
    case "payable":
      return (
        order.kingdom_tax_quantity +
        order.transport_fee_quantity +
        order.rental_fee_quantity
      );
    case "building":
      return `${building.name} ${building.plotLabel}`;
  }
}

/** Sorts a copy of the player's flat work-order list. */
export function sortMyQueueOrders(
  rows: MyQueueOrderRow[],
  sort: MyQueueSort
): MyQueueOrderRow[] {
  return [...rows].sort((a, b) =>
    compareSortValues(
      myQueueSortValue(a, sort.key),
      myQueueSortValue(b, sort.key),
      sort.dir
    )
  );
}

/** Where a row came from, before the plot read is applied. */
interface RowIdentity {
  plotId: number;
  deed: DeedComplete | null;
  owner: string;
  shorthand: string;
  level: number;
  biome: string | null;
  regionUid: string;
  regionNumber: number;
  tractNumber: number;
  plotNumber: number;
  /** "W-095-07-100" (`formatPlotLabel`). */
  plotLabel: string;
  taxRate: number;
  ppPerHour: number;
  /** Fraction off an order's PP at this level (0.1 = 10%). */
  ppDiscount: number;
  /** Food discount of the workers (negative = less food); null when unknown. */
  foodDiscount: number | null;
  specializations: string[];
  basePp: number | null;
  basePpCap: number | null;
  foremanCap: number | null;
  orderReadyMs: number | null;
  constructionState: "building" | "readyToFeed" | null;
  constructionEndsAtMs: number | null;
  construction: SplBuildingConstruction | null;
}

export interface RowContext {
  player: string;
  nowMs: number;
  /** `wo/live` / candidate value; 0 when SPL sent none (then the known 10,000). */
  timeCrystalPp: number;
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

/** Applies the plot read (queue, settings) to a row's identity. */
function buildRow(
  id: RowIdentity,
  settings: SplCurrentBuilding | null,
  { player, nowMs, timeCrystalPp }: RowContext
): BuildingRow {
  const definition = definitionByShorthand.get(id.shorthand);
  const queue = [...(settings?.work_orders ?? [])].sort(
    (a, b) => Date.parse(a.start_date) - Date.parse(b.start_date)
  );
  const running = queue.filter((order) => !isOrderFinished(order, nowMs));
  const ends = running.map((order) => Date.parse(order.end_date));
  const ppPerHour = settings?.work_order_pp ?? id.ppPerHour;
  const ppDiscount = Math.abs(
    settings?.work_order_pp_discount ?? id.ppDiscount
  );
  return {
    ...id,
    isOwn: id.owner === player,
    name: definition?.name ?? id.shorthand,
    image: definition ? buildingImageSrc(definition.image) : null,
    level: settings?.level ?? id.level,
    ppPerHour,
    ppDiscount,
    speed: ppDiscount < 1 ? ppPerHour / (1 - ppDiscount) : ppPerHour,
    timeCrystalPp: timeCrystalPp || WORK_ORDER_TIME_CRYSTAL_PP,
    specializations: settings?.specializations ?? id.specializations,
    settings,
    queue,
    finishedOrders: queue.filter((order) => isOrderFinished(order, nowMs)),
    ownOpenOrders: running.filter((order) => order.player === player),
    queueEndsAtMs: ends.length > 0 ? Math.max(...ends) : null,
    constructionState: id.constructionState,
    constructionEndsAtMs: id.constructionEndsAtMs,
    construction: id.construction,
  };
}

/** The same row with a newer plot read (e.g. live, right before placing). */
export function withSettings(
  row: BuildingRow,
  settings: SplCurrentBuilding | null,
  context: RowContext
): BuildingRow {
  return buildRow(row, settings, context);
}

/** One of the player's own building deeds. */
export function toBuildingRow(
  deed: DeedComplete,
  settings: SplCurrentBuilding | null,
  context: RowContext,
  construction: SplBuildingConstruction | null = null
): BuildingRow {
  const staking = deed.stakingDetail;
  const isConstruction = isBuildingUnderConstruction(deed);
  const validEndMs = buildingConstructionEndMs(deed, construction);
  const constructionState = !isConstruction
    ? null
    : validEndMs !== null && validEndMs <= context.nowMs
      ? "readyToFeed"
      : "building";
  return buildRow(
    {
      plotId: deed.plot_id,
      deed,
      owner: deed.player,
      shorthand: deed.buildingDetail?.building_type ?? "",
      level: deed.buildingDetail?.building_level ?? 1,
      biome: deed.deed_type,
      regionUid: deed.region_uid,
      regionNumber: deed.region_number,
      tractNumber: deed.tract_number,
      plotNumber: deed.plot_number,
      plotLabel: formatPlotLabel(deed),
      // Work orders pay the flat kingdom tax (SPL's screen: qty × 0.1).
      taxRate: TAX_RATE,
      ppPerHour: staking?.total_work_per_hour ?? 0,
      ppDiscount: 0,
      foodDiscount: staking ? workOrderFoodDiscount(staking) : 0,
      specializations: specializationsOf(deed),
      basePp: staking?.total_base_pp ?? 0,
      basePpCap: staking?.total_base_pp_cap ?? 0,
      foremanCap: staking?.foreman_base_pp_cap ?? 0,
      orderReadyMs: null,
      constructionState,
      constructionEndsAtMs:
        constructionState === "building" ? validEndMs : null,
      construction,
    },
    settings,
    context
  );
}

/** A building from SPL's candidate search for an item. */
export function rowFromCandidate(
  candidate: SplBuildingCandidate,
  settings: SplCurrentBuilding | null,
  context: RowContext
): BuildingRow {
  return buildRow(
    {
      plotId: candidate.plot_id,
      deed: null,
      owner: candidate.building_owner,
      shorthand: candidate.building_type,
      level: candidate.building_level,
      biome: candidate.biome,
      regionUid: candidate.region_uid,
      regionNumber: candidate.region_number,
      tractNumber: candidate.tract_number,
      plotNumber: candidate.plot_number,
      plotLabel: formatPlotLabel(candidate),
      // Work orders pay the flat kingdom tax (SPL's screen: qty × 0.1).
      taxRate: TAX_RATE,
      ppPerHour: candidate.building_work_order_pp,
      ppDiscount: candidate.work_order_pp_discount,
      foodDiscount: workOrderFoodDiscount(candidate),
      specializations: [],
      basePp: null,
      basePpCap: null,
      foremanCap: null,
      orderReadyMs: Date.parse(candidate.expected_end_date),
      constructionState: null,
      constructionEndsAtMs: null,
      construction: null,
    },
    settings,
    context
  );
}

/** Another player's building the player has an order on (from its deed). */
export function rowFromDeed(
  deed: Pick<
    SplDeed,
    | "plot_id"
    | "player"
    | "building_type"
    | "deed_type"
    | "region_uid"
    | "region_number"
    | "tract_number"
    | "plot_number"
    | "territory"
  >,
  settings: SplCurrentBuilding | null,
  context: RowContext
): BuildingRow {
  return buildRow(
    {
      plotId: deed.plot_id,
      deed: null,
      owner: deed.player,
      shorthand: settings?.building_type ?? deed.building_type ?? "",
      level: settings?.level ?? 1,
      biome: deed.deed_type,
      regionUid: deed.region_uid,
      regionNumber: deed.region_number,
      tractNumber: deed.tract_number,
      plotNumber: deed.plot_number,
      plotLabel: formatPlotLabel(deed),
      taxRate: TAX_RATE,
      ppPerHour: 0,
      ppDiscount: 0,
      // The deed read carries no staking detail, so the discount is unknown.
      foodDiscount: null,
      specializations: [],
      basePp: null,
      basePpCap: null,
      foremanCap: null,
      orderReadyMs: null,
      constructionState: null,
      constructionEndsAtMs: null,
      construction: null,
    },
    settings,
    context
  );
}

export type BuildingSortKey =
  | "name"
  | "level"
  | "plot"
  | "owner"
  | "queue"
  | "free"
  | "ready"
  | "speed"
  | "rent"
  | "pp";

export interface BuildingSort {
  key: BuildingSortKey;
  dir: "asc" | "desc";
}

function sortValue(
  row: BuildingRow,
  key: BuildingSortKey
): number | string | null {
  switch (key) {
    case "name":
      return row.name;
    case "level":
      return row.level;
    case "plot":
      return row.regionNumber * 1_000_000 + row.plotId;
    case "owner":
      return row.owner;
    case "queue":
      return row.queue.length;
    case "free":
      return row.queueEndsAtMs ?? 0;
    case "ready":
      return row.orderReadyMs;
    case "speed":
      return row.speed;
    case "rent":
      return row.isOwn ? 0 : (row.settings?.rent_percent ?? null);
    case "pp":
      return row.ppPerHour;
  }
}

/** A sorted copy; null keeps the source order (e.g. SPL's soonest first). */
export function sortBuildingRows(
  rows: BuildingRow[],
  sort: BuildingSort | null
): BuildingRow[] {
  if (!sort) return rows;
  return [...rows].sort((a, b) =>
    compareSortValues(sortValue(a, sort.key), sortValue(b, sort.key), sort.dir)
  );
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

/** Rows whose terrain has one of the selected affinities; none means all. */
export function filterAffinityRows(
  rows: BuildingRow[],
  selected: readonly AffinityId[]
): BuildingRow[] {
  if (selected.length === 0) return rows;
  return rows.filter((row) => {
    const affinity = affinityOfTerrain(row.biome);
    return affinity !== null && selected.includes(affinity.id);
  });
}

/** Number of rows per affinity; affinities without rows are absent. */
export function countAffinities(
  rows: BuildingRow[]
): Partial<Record<AffinityId, number>> {
  const counts: Partial<Record<AffinityId, number>> = {};
  for (const row of rows) {
    const id = affinityOfTerrain(row.biome)?.id;
    if (id) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

/** Regions containing at least one of the player's buildings or constructions. */
export function filterBuildingRegions(
  regions: RegionOption[],
  buildings: Pick<DeedComplete, "region_uid">[]
): RegionOption[] {
  const buildingRegions = new Set(
    buildings.map((building) => building.region_uid)
  );
  return regions.filter((region) => buildingRegions.has(region.uid));
}

/**
 * The building a work order goes to, as the Place dialog needs it. Rent and
 * the owner's limits only apply on other players' buildings.
 */
export interface WorkOrderTarget {
  plotId: number;
  name: string;
  shorthand: string;
  level: number;
  biome: string | null;
  /** Region the building is in (transport fee when the output goes elsewhere). */
  regionUid: string;
  owner: string;
  isOwn: boolean;
  taxRate: number;
  /** Share of the output the owner keeps; 0 on your own building. */
  rentRate: number;
  /** Food discount of the workers (negative = less food); null when unknown. */
  foodDiscount: number | null;
  ppPerHour: number;
  timeCrystalPp: number;
  specializations: string[];
  queue: SplBuildingPlotOrder[];
  finishedCount: number;
  /** From SPL; null when unknown (then the catalog's level value is used). */
  maxQueueSize: number | null;
  /** The building's order limits; null when its settings couldn't be read. */
  limits: WorkOrderLimits | null;
}

export function targetFromRow(row: BuildingRow): WorkOrderTarget {
  const s = row.settings;
  return {
    plotId: row.plotId,
    name: row.name,
    shorthand: row.shorthand,
    level: row.level,
    biome: row.biome,
    regionUid: row.regionUid,
    owner: row.owner,
    isOwn: row.isOwn,
    taxRate: row.taxRate,
    rentRate: row.isOwn ? 0 : (s?.rent_percent ?? 0),
    foodDiscount: row.foodDiscount,
    ppPerHour: row.ppPerHour,
    timeCrystalPp: row.timeCrystalPp,
    specializations: row.specializations,
    queue: row.queue,
    finishedCount: row.finishedOrders.length,
    maxQueueSize: s?.max_queue_size ?? null,
    // SPL's Work Orders screen checks these on every building, yours too.
    limits: !s
      ? null
      : {
          minItems: s.min_items_in_work_order,
          maxItems: s.max_items_in_work_order,
          maxHours: s.max_work_order_hours,
        },
  };
}

/** One resource a claim pays out to the player, and where it lands. */
export interface ClaimLine {
  orderId: number;
  plotId: number;
  /** The building's name when its row is loaded; null otherwise. */
  building: string | null;
  symbol: string;
  quantity: number;
  /** Region it lands in; null = the player's balance (PB items). */
  regionUid: string | null;
  /**
   * `own`: an order the player placed (their share, after tax, transport and
   * rent); `rent`: a renter's order on the player's building (the rent).
   */
  kind: "own" | "rent";
  /** The building owner (own orders) or the renter (rent). */
  counterparty: string;
}

/**
 * What claiming pays out: the player's finished orders (from `wo/live`) land
 * in their destination region, PB items in the balance; renters' finished
 * orders on the player's buildings pay the rent, assumed to land in the
 * building's region.
 */
export function claimLines(
  ownOrders: SplBuildingWorkOrder[],
  rows: BuildingRow[],
  player: string,
  nowMs: number
): ClaimLine[] {
  const byPlot = new Map(rows.map((row) => [row.plotId, row]));
  const own = ownOrders
    .filter((order) => isOrderFinished(order, nowMs))
    .map((order): ClaimLine => ({
      orderId: order.work_order_id,
      plotId: order.plot_id,
      building: byPlot.get(order.plot_id)?.name ?? null,
      symbol: order.item_symbol,
      quantity: order.player_quantity,
      regionUid: order.item_type === "PB" ? null : order.destination_region_uid,
      kind: "own",
      counterparty: order.building_owner,
    }));
  const rent = rows
    .filter((row) => row.isOwn)
    .flatMap((row) =>
      row.finishedOrders
        .filter((order) => order.player !== player)
        .map((order): ClaimLine => ({
          orderId: order.id,
          plotId: row.plotId,
          building: row.name,
          symbol: order.item_symbol,
          quantity: order.rental_fee_quantity,
          regionUid: order.item_type === "PB" ? null : row.regionUid,
          kind: "rent",
          counterparty: order.player,
        }))
    );
  return [...own, ...rent];
}
