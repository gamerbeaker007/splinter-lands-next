"use client";

import { resourceName } from "@/components/resource/ResourceLabel";
import type { WorkOrderCatalog } from "@/lib/shared/buildings/work-order-catalog";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { Autocomplete, Box, TextField } from "@mui/material";
import { useMemo } from "react";

interface ItemOption {
  symbol: string;
  name: string;
  /** Building types that make it, for grouping. */
  madeIn: string;
}

/** Every item any building can make (deduplicated over biomes and levels). */
function itemOptions(catalog: WorkOrderCatalog): ItemOption[] {
  const bySymbol = new Map<string, Set<string>>();
  for (const building of Object.values(catalog)) {
    for (const recipes of Object.values(building.recipesByBiome)) {
      for (const recipe of recipes) {
        const set = bySymbol.get(recipe.symbol) ?? new Set<string>();
        set.add(building.name);
        bySymbol.set(recipe.symbol, set);
      }
    }
  }
  return [...bySymbol.entries()]
    .map(([symbol, madeIn]) => ({
      symbol,
      name: resourceName(symbol),
      madeIn: [...madeIn].sort().join(" / "),
    }))
    .sort(
      (a, b) => a.madeIn.localeCompare(b.madeIn) || a.name.localeCompare(b.name)
    );
}

/** What to make: any work order output, grouped by the building that makes it. */
export default function ItemPicker({
  catalog,
  value,
  onChange,
}: {
  catalog: WorkOrderCatalog;
  value: string | null;
  onChange: (symbol: string | null) => void;
}) {
  const items = useMemo(() => itemOptions(catalog), [catalog]);
  return (
    <Autocomplete
      size="small"
      options={items}
      value={items.find((i) => i.symbol === value) ?? null}
      onChange={(_, next) => onChange(next?.symbol ?? null)}
      groupBy={(option) => option.madeIn}
      getOptionLabel={(option) => option.name}
      isOptionEqualToValue={(a, b) => a.symbol === b.symbol}
      autoHighlight
      sx={{ minWidth: 260 }}
      renderOption={({ key, ...props }, option) => (
        <Box component="li" key={key} {...props} sx={{ gap: 1 }}>
          <Box
            component="img"
            src={resourceIconUrl(option.symbol)}
            alt=""
            aria-hidden="true"
            sx={{ width: 22, height: 22, objectFit: "contain" }}
          />
          {option.name}
        </Box>
      )}
      renderInput={(params) => <TextField {...params} label="What to make" />}
    />
  );
}
