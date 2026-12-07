// Not a server action module. Values derived from the raw in-memory caches
// (*-data-cache.ts), recomputed only when one of those caches is reloaded.
import { ChartPeriod } from "@/lib/shared/chartPeriod";

type Entry = { deps: readonly unknown[]; value: unknown };

const store = globalThis as unknown as {
  __derivedCaches?: Map<string, Entry>;
};
store.__derivedCaches ??= new Map();

/**
 * Memoizes `derive(deps)` while every dependency is the same object. The raw
 * caches hand out the same array until they are invalidated, so a reload
 * (cache refresh route) recomputes on the next read.
 */
export function createDerivedCache<Deps extends readonly unknown[], V>(
  key: string,
  loadDeps: () => Promise<Deps>,
  derive: (deps: Deps) => V
): () => Promise<V> {
  return async () => {
    const deps = await loadDeps();
    const current = store.__derivedCaches!.get(key);
    if (
      current &&
      current.deps.length === deps.length &&
      current.deps.every((dep, i) => dep === deps[i])
    ) {
      return current.value as V;
    }
    const value = derive(deps);
    store.__derivedCaches!.set(key, { deps, value });
    return value;
  };
}

/**
 * A derived cache per chart period: `derive` runs once per period per reload
 * of the dependencies.
 */
export function createPeriodCache<Deps extends readonly unknown[], V>(
  key: string,
  loadDeps: () => Promise<Deps>,
  derive: (deps: Deps, period: ChartPeriod) => V
): (period: ChartPeriod) => Promise<V> {
  const perPeriod = createDerivedCache(key, loadDeps, (deps) => ({
    deps,
    values: {} as Partial<Record<ChartPeriod, V>>,
  }));
  return async (period) => {
    const memo = await perPeriod();
    if (!(period in memo.values)) {
      memo.values[period] = derive(memo.deps, period);
    }
    return memo.values[period] as V;
  };
}
