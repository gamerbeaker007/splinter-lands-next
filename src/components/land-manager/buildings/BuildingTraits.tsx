"use client";

import { resourceName } from "@/components/resource/ResourceLabel";
import { affinityOfTerrain } from "@/lib/shared/buildings/building-data";
import {
  isRecipeSpecialized,
  recipesAtLevel,
  type WorkOrderCatalog,
} from "@/lib/shared/buildings/work-order-catalog";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { Box, Stack, Tooltip, Typography } from "@mui/material";

/** Icons shown before the rest collapses into "+N". */
const MAX_ICONS = 3;

function Icon({ src, title }: { src: string; title: string }) {
  return (
    <Tooltip title={title}>
      <Box
        component="img"
        src={src}
        alt={title}
        sx={{ width: 20, height: 20, objectFit: "contain", flexShrink: 0 }}
      />
    </Tooltip>
  );
}

/**
 * What a building makes: its specialisation when it has one (mill, furnace),
 * otherwise every recipe its level unlocks on its terrain.
 */
export function buildingOutputs(
  catalog: WorkOrderCatalog | null,
  building: {
    shorthand: string;
    level: number;
    biome: string | null;
    specializations: string[];
  }
): string[] {
  const recipes = catalog
    ? recipesAtLevel(
        catalog[building.shorthand],
        building.biome,
        building.level
      )
    : [];
  const made = recipes
    .filter((r) => isRecipeSpecialized(r, recipes, building.specializations))
    .map((r) => r.symbol);
  return [...new Set(made.length > 0 ? made : building.specializations)];
}

/** Small icons of what a building makes. */
export function MakesIcons({ symbols }: { symbols: string[] }) {
  if (symbols.length === 0) {
    return (
      <Typography variant="caption" color="text.secondary">
        –
      </Typography>
    );
  }
  const rest = symbols.slice(MAX_ICONS);
  return (
    <Stack direction="row" spacing={0.25} alignItems="center">
      {symbols.slice(0, MAX_ICONS).map((symbol) => (
        <Icon
          key={symbol}
          src={resourceIconUrl(symbol)}
          title={resourceName(symbol)}
        />
      ))}
      {rest.length > 0 && (
        <Tooltip
          title={
            <Stack spacing={0.75} sx={{ py: 0.25 }}>
              {rest.map((symbol) => (
                <Stack
                  key={symbol}
                  direction="row"
                  spacing={0.75}
                  alignItems="center"
                >
                  <Box
                    component="img"
                    src={resourceIconUrl(symbol)}
                    alt=""
                    sx={{ width: 20, height: 20, objectFit: "contain" }}
                  />
                  <Typography variant="caption">
                    {resourceName(symbol)}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          }
        >
          <Typography variant="caption" color="text.secondary">
            +{rest.length}
          </Typography>
        </Tooltip>
      )}
    </Stack>
  );
}

/**
 * Terrain-specific work-order inputs; Mill orders use Grain instead. Without
 * a building (`shorthand` null, a worksite plot) the plot's whole affinity
 * is shown: its food and its stone.
 */
export function AffinityIcons({
  deedType,
  shorthand,
}: {
  deedType: string | null;
  shorthand: string | null;
}) {
  if (shorthand === "mill") {
    return (
      <Typography variant="caption" color="text.secondary">
        –
      </Typography>
    );
  }

  const affinity = affinityOfTerrain(deedType);
  if (!affinity) {
    return (
      <Typography variant="caption" color="text.secondary">
        –
      </Typography>
    );
  }
  return (
    <Stack direction="row" spacing={0.25} alignItems="center">
      <Icon
        src={resourceIconUrl(affinity.foodSymbol)}
        title={
          shorthand === null
            ? `${affinity.name} affinity food: ${affinity.food}`
            : `Work order food: ${affinity.food}`
        }
      />
      {(shorthand === "assembly" || shorthand === null) && (
        <Icon
          src={resourceIconUrl(affinity.stoneSymbol)}
          title={
            shorthand === null
              ? `${affinity.name} affinity stone: ${affinity.stone}`
              : `Artifice Assembly work-order stone: ${affinity.stone}`
          }
        />
      )}
    </Stack>
  );
}
