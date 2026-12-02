/**
 * worksite:  produced by worksites (production + consumption known).
 * ore_group: all ores together; mines produce a random mix, so production and
 *            consumption only exist for the group.
 * ore:       one ore type (supply and measured change only).
 * other:     refined goods, AURA, RESEARCH… (supply and measured change only).
 */
export type SupplyResourceKind = "worksite" | "ore_group" | "ore" | "other";

export type ResourceSupplyRow = {
  kind: SupplyResourceKind;
  /** In regions (player inventories). */
  supply: number | null;
  /** In the land liquidity pools (trade hub). */
  trade_hub_supply: number | null;
  total_supply: number | null;
  /** Theoretical worksite output per day at this day's snapshot. */
  daily_production: number | null;
  /** Theoretical worksite consumption per day at this day's snapshot. */
  worksite_consume: number | null;
  /** What this resource's worksites consume per day, by symbol. */
  consumes: Record<string, number>;
  /** Measured change in total supply since the previous day's snapshot. */
  net_change: number | null;
  /** Production assumed over the last 24 h: mean of both days' rates. */
  window_production: number | null;
  /** Worksite consumption over the last 24 h: mean of both days' rates. */
  window_worksite_consume: number | null;
  /** previous total supply + window production − total supply. */
  implied_consume: number | null;
  /** Mean of implied_consume over the last 7 days that have one. */
  implied_consume_7d: number | null;
  /** implied_consume_7d − worksite consumption over the same days. */
  other_consume_7d: number | null;
  /** Days behind the 7-day averages (1-7). */
  days_7d: number;
};

export type ResourceSupplyOverview = {
  date: string;
  resource: Record<string, ResourceSupplyRow>;
};
