import {
  ResourceHubMetrics,
  ResourceSupply,
  ResourceTracking,
} from "@/generated/prisma/client";
import { resourceRank } from "@/lib/shared/resourceGroups";
import { ORE_RESOURCES, PRODUCING_RESOURCES } from "@/lib/shared/statics";
import {
  ResourceSupplyOverview,
  ResourceSupplyRow,
  SupplyResourceKind,
} from "@/types/resourceSupplyOverview";

const DAY_MS = 86_400_000;
const ROLLING_DAYS = 7;
const ORE = "ORE";
const ORE_SET = new Set([ORE, ...ORE_RESOURCES]);
// Worksite rows of resource_tracking. IRON (a planner copy of ORE) and the
// TAX rows are left out so nothing is counted twice.
const WORKSITE_SET = new Set(PRODUCING_RESOURCES);

type Snapshot = {
  region: number;
  lp: number | null;
  /** From /land/resources/supply; legacy leaderboard rows are not comparable. */
  measured: boolean;
};

type DayInput = {
  supply: Map<string, Snapshot>;
  production: Map<string, number>;
  /** Daily worksite consumption per consumed symbol. */
  consumed: Map<string, number>;
  /** Per producing resource: what its worksites consume per day. */
  consumes: Map<string, Record<string, number>>;
};

const dayKey = (date: Date) => new Date(date).toISOString().split("T")[0];

function previousDay(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - DAY_MS)
    .toISOString()
    .split("T")[0];
}

function kindOf(symbol: string): SupplyResourceKind {
  if (symbol === ORE) return "ore_group";
  if (ORE_SET.has(symbol)) return "ore";
  if (WORKSITE_SET.has(symbol)) return "worksite";
  return "other";
}

function costsOf(row: ResourceTracking): Record<string, number> {
  const json = row.costs_per_hour;
  if (json && typeof json === "object" && !Array.isArray(json)) {
    return Object.fromEntries(
      Object.entries(json).filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === "number" && Number.isFinite(entry[1])
      )
    );
  }
  return {
    GRAIN: row.cost_per_h_grain ?? 0,
    WOOD: row.cost_per_h_wood ?? 0,
    STONE: row.cost_per_h_stone ?? 0,
    IRON: row.cost_per_h_iron ?? 0,
  };
}

function buildDay(
  supply: ResourceSupply[],
  tracking: ResourceTracking[],
  tradeHub: ResourceHubMetrics[]
): DayInput {
  const hub = new Map(
    tradeHub.map((t) => [t.token_symbol, Number(t.resource_quantity)])
  );
  const snapshots = new Map<string, Snapshot>();
  for (const s of supply) {
    const measured = s.in_region !== null;
    snapshots.set(s.resource, {
      region: Number(s.in_region ?? s.total_supply),
      lp: s.in_lp !== null ? Number(s.in_lp) : (hub.get(s.resource) ?? null),
      measured,
    });
  }

  // Only the individual ores exist in inventories; the group is their sum.
  const ores = ORE_RESOURCES.map((ore) => snapshots.get(ore)).filter(
    (s): s is Snapshot => s !== undefined
  );
  if (ores.length > 0) {
    snapshots.set(ORE, {
      region: ores.reduce((acc, s) => acc + s.region, 0),
      lp: ores.reduce((acc, s) => acc + (s.lp ?? 0), 0),
      measured:
        ores.length === ORE_RESOURCES.length && ores.every((s) => s.measured),
    });
  }

  const production = new Map<string, number>();
  const consumed = new Map<string, number>();
  const consumes = new Map<string, Record<string, number>>();
  for (const row of tracking) {
    if (!WORKSITE_SET.has(row.token_symbol)) continue;
    production.set(row.token_symbol, (row.rewards_per_hour ?? 0) * 24);
    const daily: Record<string, number> = {};
    for (const [symbol, perHour] of Object.entries(costsOf(row))) {
      if (perHour <= 0) continue;
      daily[symbol] = perHour * 24;
      // Recipes consume a specific ore; it leaves the ore group.
      const target = ORE_SET.has(symbol) ? ORE : symbol;
      consumed.set(target, (consumed.get(target) ?? 0) + perHour * 24);
    }
    consumes.set(row.token_symbol, daily);
  }

  return { supply: snapshots, production, consumed, consumes };
}

function mean(values: (number | null | undefined)[]): number | null {
  const present = values.filter(
    (v): v is number => typeof v === "number" && Number.isFinite(v)
  );
  if (present.length === 0) return null;
  return present.reduce((acc, v) => acc + v, 0) / present.length;
}

const totalOf = (s: Snapshot | undefined) =>
  s ? s.region + (s.lp ?? 0) : null;

function orderResources(symbols: Set<string>): string[] {
  return [...symbols].sort(
    (a, b) => resourceRank(a) - resourceRank(b) || a.localeCompare(b)
  );
}

/**
 * Builds the supply overview for every stored day.
 *
 * Supply is measured once a day by the worker. Production and worksite
 * consumption are theoretical rates from the worksite snapshot of that day.
 * Total consumption (worksites, buildings, worker orders, anything else) is
 * implied by the balance: previous supply + production − today's supply.
 * Day-to-day values swing with harvest timing, so a 7-day mean is reported.
 */
export function computeResourceSupplyHistory(
  supply: ResourceSupply[],
  tracking: ResourceTracking[],
  tradeHub: ResourceHubMetrics[]
): ResourceSupplyOverview[] {
  const group = <T extends { date: Date }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const row of rows) {
      const key = dayKey(row.date);
      map.set(key, [...(map.get(key) ?? []), row]);
    }
    return map;
  };
  const supplyByDay = group(supply);
  const trackingByDay = group(tracking);
  const hubByDay = group(tradeHub);

  const dates = [...supplyByDay.keys()].sort();
  const days = new Map(
    dates.map((date) => [
      date,
      buildDay(
        supplyByDay.get(date) ?? [],
        trackingByDay.get(date) ?? [],
        hubByDay.get(date) ?? []
      ),
    ])
  );

  const result: ResourceSupplyOverview[] = [];
  for (const date of dates) {
    const today = days.get(date)!;
    const prev = days.get(previousDay(date));
    const symbols = new Set([
      ...today.supply.keys(),
      ...today.production.keys(),
    ]);

    const resource: Record<string, ResourceSupplyRow> = {};
    for (const symbol of orderResources(symbols)) {
      const kind = kindOf(symbol);
      const flows = kind === "worksite" || kind === "ore_group";
      const snap = today.supply.get(symbol);
      const prevSnap = prev?.supply.get(symbol);
      const comparable = !!snap?.measured && !!prevSnap?.measured;
      const total = totalOf(snap);
      const net_change = comparable ? total! - totalOf(prevSnap)! : null;

      const production = flows ? (today.production.get(symbol) ?? null) : null;
      const worksiteConsume = flows ? (today.consumed.get(symbol) ?? 0) : null;
      const window_production = flows
        ? mean([prev?.production.get(symbol), production])
        : null;
      const window_worksite_consume = flows
        ? (mean([prev?.consumed.get(symbol), today.consumed.get(symbol)]) ?? 0)
        : null;
      const implied_consume =
        net_change !== null && window_production !== null
          ? window_production - net_change
          : null;

      resource[symbol] = {
        kind,
        supply: snap ? snap.region : null,
        trade_hub_supply: snap ? snap.lp : null,
        total_supply: total,
        daily_production: production,
        worksite_consume: worksiteConsume,
        consumes: today.consumes.get(symbol) ?? {},
        net_change,
        window_production,
        window_worksite_consume,
        implied_consume,
        implied_consume_7d: null,
        other_consume_7d: null,
        days_7d: 0,
      };
    }
    result.push({ date, resource });
  }

  // Rolling means over the calendar days [date − 6, date].
  const byDate = new Map(result.map((entry) => [entry.date, entry]));
  for (const entry of result) {
    const window: ResourceSupplyOverview[] = [];
    let cursor = entry.date;
    for (let i = 0; i < ROLLING_DAYS; i++) {
      const day = byDate.get(cursor);
      if (day) window.push(day);
      cursor = previousDay(cursor);
    }
    for (const [symbol, row] of Object.entries(entry.resource)) {
      const rows = window
        .map((day) => day.resource[symbol])
        .filter((r) => r?.implied_consume != null);
      if (rows.length === 0) continue;
      const implied = mean(rows.map((r) => r.implied_consume))!;
      const worksite = mean(rows.map((r) => r.window_worksite_consume)) ?? 0;
      row.implied_consume_7d = implied;
      row.other_consume_7d = implied - worksite;
      row.days_7d = rows.length;
    }
  }

  return result;
}
