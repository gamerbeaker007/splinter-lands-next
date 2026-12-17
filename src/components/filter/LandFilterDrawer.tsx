"use client";

import { getAvailableFilterValues } from "@/lib/backend/actions/filter/filter-actions";
import { useFilters } from "@/lib/frontend/context/FilterContext";
import { loadPlayerDeedList } from "@/lib/frontend/player-data";
import { buildFilterOptions } from "@/lib/shared/filterOptions";
import { countActiveFilters } from "@/lib/frontend/utils/activeFilterCount";
import { EnableFilterOptions, FilterInput } from "@/types/filters";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useMemo } from "react";
import AttributeFilter from "./AttributeFilter";
import LocationFilter from "./LocationFilter";
import FilterPanelShell from "./panel/FilterPanelShell";
import PlayerFilter from "./PlayerFilter";
import ResetFiltersButton from "./reset-filters/ResetFiltersButton";
import Sorting from "./Sorting";

type Props = {
  player?: string | null;
  filtersEnabled?: Partial<EnableFilterOptions>;
};

/**
 * A player's options come from their own deeds, read in the browser (the same
 * in-tab memo the player pages load), so a player the database doesn't hold
 * yet still gets options. Without a player: the site-wide options (server).
 */
const loadFilterValues = async (player: string): Promise<FilterInput> => {
  const p = player.trim().toLowerCase();
  if (!p) return getAvailableFilterValues(null);
  return buildFilterOptions(await loadPlayerDeedList(p));
};

export default function LandFilterDrawer({ player, filtersEnabled }: Props) {
  const { filters, locationOverride } = useFilters();

  // "" keys the site-wide (player-less) option set.
  const { data: availableOptions, loading } = useAsyncData(
    player?.trim().toLowerCase() ?? "",
    () => loadFilterValues(player ?? ""),
    { errorMessage: "Failed to load filter options" }
  );

  // Merge any location override on top of the fetched (site-wide) options.
  // Categorical filters always use the fetched options.
  const effectiveOptions = useMemo<FilterInput | null>(() => {
    if (!availableOptions) return null;
    if (!locationOverride) return availableOptions;
    return { ...availableOptions, ...locationOverride };
  }, [availableOptions, locationOverride]);

  // Sorting is a presentation choice, not a filter — keep it out of the badge.
  const activeCount = useMemo(
    () => countActiveFilters(filters, ["sorting"]),
    [filters]
  );

  return (
    <FilterPanelShell
      title="Filters"
      activeCount={activeCount}
      loading={loading}
      ready={effectiveOptions !== null}
      footer={<ResetFiltersButton />}
    >
      {effectiveOptions && (
        <>
          {(filtersEnabled?.regions !== false ||
            filtersEnabled?.tracts !== false ||
            filtersEnabled?.plots !== false) && (
            <LocationFilter
              options={effectiveOptions}
              showRegion={filtersEnabled?.regions ?? true}
              showTract={filtersEnabled?.tracts ?? true}
              showPlot={filtersEnabled?.plots ?? true}
            />
          )}
          {filtersEnabled?.attributes !== false && (
            <AttributeFilter
              options={effectiveOptions}
              filtersEnabled={filtersEnabled}
            />
          )}
          {filtersEnabled?.player !== false && (
            <PlayerFilter options={effectiveOptions} />
          )}

          {filtersEnabled?.sorting !== false && <Sorting />}
        </>
      )}
    </FilterPanelShell>
  );
}
