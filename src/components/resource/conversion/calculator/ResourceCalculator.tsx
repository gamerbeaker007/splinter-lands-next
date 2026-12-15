"use client";

import { ResourcePresets } from "@/components/resource/conversion/calculator/ResourcePresets";
import {
  unpricedResources,
  useResourceConversion,
} from "@/components/resource/conversion/calculator/userResourceConversion";
import { ResourceIconToggleGroup } from "@/components/resource/ResourceIconToggleGroup";
import {
  keepWholeSymbols,
  productionPresets,
  scalePreset,
  type ResourcePreset,
} from "@/constants/conversion/presets";
import type { BuildingCatalog } from "@/lib/shared/buildings/building-catalog";
import {
  affinities,
  splSymbolNames,
  type AffinityId,
} from "@/lib/shared/buildings/building-data";
import { formatNumber } from "@/lib/formatters";
import { TRADE_HUB_FEE_PCT } from "@/lib/shared/statics";
import { Prices } from "@/types/price";
import { InfoOutlined, Refresh } from "@mui/icons-material";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useMemo, useState } from "react";
import { PriceImpactCalculatorWrapper } from "../swap/PriceImpactCalculatorWrapper";
import { calculatorResources, resourceIconSrc } from "./calculatorResources";
import { ResourceInput } from "./ResourceInput";
import { ResourceOutput } from "./resourceOutput";

type Props = {
  prices: Prices | null;
  /** Every trade hub pool symbol, liquid or not. */
  pools: readonly string[];
  loading: boolean;
  error: string | null;
  fetchPrices: () => void;
  catalog: BuildingCatalog;
};

/** The number in `text` when it is above 0, else null. */
function positiveNumber(text: string): number | null {
  const value = Number(text);
  return text.trim() !== "" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

export function ResourceCalculator({
  prices,
  pools,
  loading,
  error,
  fetchPrices,
  catalog,
}: Props) {
  const [quantity, setQuantity] = useState("1");
  const [affinity, setAffinity] = useState<AffinityId>("life");
  const [baseOnly, setBaseOnly] = useState(true);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const qty = positiveNumber(quantity) ?? 1;
  // Off: pooled inputs (planks, bars, stones, foods) and Research are kept
  // whole instead of being broken down (`keepWholeSymbols`).
  const presetsFor = (nextAffinity: AffinityId, nextBaseOnly: boolean) =>
    productionPresets(
      catalog,
      nextAffinity,
      nextBaseOnly ? undefined : keepWholeSymbols(pools)
    );
  const presets = useMemo(
    () =>
      productionPresets(
        catalog,
        affinity,
        baseOnly ? undefined : keepWholeSymbols(pools)
      ),
    [catalog, affinity, baseOnly, pools]
  );
  const [resourcesInput, setResourcesInput] = useState<Record<string, number>>(
    {}
  );
  const [decExtra, setDecExtra] = useState(0);
  const [selectedResources, setSelectedResources] = useState<string[]>([]);
  const { buy, sell } = useResourceConversion(
    resourcesInput,
    selectedResources,
    decExtra,
    prices
  );

  // Pool resources first; a preset input without a pool (e.g. Cinder) is
  // still listed so it can be seen and deselected.
  const priced = calculatorResources(pools, prices);
  const resources = [
    ...priced,
    ...selectedResources.filter((res) => !priced.includes(res)),
  ];
  const missing = unpricedResources(resourcesInput, selectedResources, prices);
  const label = (res: string) => splSymbolNames[res] ?? res;

  const handleChange = (resource: string, value: number) => {
    setActivePreset(null);
    setResourcesInput((prev) => ({ ...prev, [resource]: value }));
    setDecExtra(0);
  };

  const applyPreset = (unit: ResourcePreset, units = qty) => {
    const preset = scalePreset(unit, units);
    setActivePreset(preset.name);
    setResourcesInput(preset.input);
    setSelectedResources(
      Object.keys(preset.input).filter((res) => preset.input[res] !== 0)
    );
    setDecExtra(preset.decExtra);
  };

  // Re-apply the chosen preset with the new quantity or recipe settings.
  const changeSettings = (next: {
    affinity?: AffinityId;
    baseOnly?: boolean;
    qty?: number;
  }) => {
    const nextAffinity = next.affinity ?? affinity;
    const nextBaseOnly = next.baseOnly ?? baseOnly;
    setAffinity(nextAffinity);
    setBaseOnly(nextBaseOnly);
    const preset = activePreset
      ? presetsFor(nextAffinity, nextBaseOnly).find(
          (p) => p.name === activePreset
        )
      : undefined;
    if (preset) applyPreset(preset, next.qty ?? qty);
  };

  const clear = () => {
    setActivePreset(null);
    setResourcesInput({});
    setSelectedResources([]);
    setDecExtra(0);
  };

  return (
    <Box display="flex" flexDirection="column" gap={2}>
      <Box
        p={2}
        border="1px solid #ddd"
        borderRadius={4}
        borderColor="secondary.main"
        display="flex"
        flexDirection="column"
        gap={2}
      >
        <Box display="flex" flexWrap="wrap" alignItems="center" gap={2}>
          <Tooltip
            title="How many of the preset item to make; the preset amounts are multiplied by it."
            placement="top"
          >
            <TextField
              size="small"
              type="number"
              label="Quantity"
              value={quantity}
              error={positiveNumber(quantity) === null}
              onChange={(event) => {
                setQuantity(event.target.value);
                const next = positiveNumber(event.target.value);
                if (next !== null) changeSettings({ qty: next });
              }}
              slotProps={{ htmlInput: { min: 1, step: 1 } }}
              sx={{ width: 110 }}
            />
          </Tooltip>
          <Tooltip
            title="Plot affinity of every building in the recipe (as on the Production Flow page). It decides the food, stone and magical resource used."
            placement="top"
          >
            <TextField
              select
              size="small"
              label="Plot affinity"
              value={affinity}
              onChange={(event) =>
                changeSettings({ affinity: event.target.value as AffinityId })
              }
              sx={{ minWidth: 180 }}
            >
              {affinities.map((entry) => (
                <MenuItem key={entry.id} value={entry.id}>
                  {entry.name} · {entry.terrains}
                </MenuItem>
              ))}
            </TextField>
          </Tooltip>
          <Tooltip
            title="On: presets break every input down to base resources. Off: inputs with their own trade hub pool (planks, bars, elemental stones and foods) are bought as-is, and Research is kept whole (it has no price, so the totals leave it out)."
            placement="top"
          >
            <FormControlLabel
              control={
                <Switch
                  checked={baseOnly}
                  onChange={(event) =>
                    changeSettings({ baseOnly: event.target.checked })
                  }
                />
              }
              label="Base resources only"
            />
          </Tooltip>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Refresh />}
            onClick={() => fetchPrices()}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh Prices"}
          </Button>
          <Tooltip
            title={`Trade hub prices, including the ${TRADE_HUB_FEE_PCT}% fee in the calculations.`}
            placement="top"
          >
            <InfoOutlined
              color="info"
              aria-label="Price info"
              sx={{ cursor: "help" }}
            />
          </Tooltip>
        </Box>

        <ResourcePresets
          presets={presets}
          active={activePreset}
          onSelect={applyPreset}
          onClear={clear}
        />

        {error && (
          <Alert severity="error">
            <AlertTitle>Error</AlertTitle>
            Failed to fetch prices: {error}
          </Alert>
        )}
        {missing.length > 0 && (
          <Alert severity="info">
            No trade hub price for{" "}
            {missing
              .map(
                (res) => `${label(res)} (${formatNumber(resourcesInput[res])})`
              )
              .join(", ")}
            : the totals leave {missing.length === 1 ? "it" : "them"} out.
          </Alert>
        )}

        <Box>
          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
            Select resources
          </Typography>
          <ResourceIconToggleGroup
            label="Calculator resources"
            grouped
            justifyContent="flex-start"
            options={resources.map((resource) => ({
              value: resource,
              resource,
              label: label(resource),
              image: resourceIconSrc(resource),
            }))}
            value={selectedResources}
            onChange={(value) => {
              // A manual change no longer matches the preset.
              setActivePreset(null);
              setSelectedResources(value);
              setDecExtra(0);
            }}
          />
        </Box>
        <Box display="flex" flexWrap="wrap" gap={2} alignItems="center">
          {resources
            .filter((res) => selectedResources.includes(res))
            .map((res) => (
              <Box key={res} display="flex" alignItems="center">
                <ResourceInput
                  resource={res}
                  value={resourcesInput[res] ?? 0}
                  onChange={(val) => handleChange(res, val)}
                />
              </Box>
            ))}
        </Box>
        {selectedResources.length === 0 && (
          <Typography color="text.secondary">
            Select a resource or choose a preset to enter amounts.
          </Typography>
        )}
        <Box>
          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
            Total for selected resources
          </Typography>
          <ResourceOutput
            buy={buy}
            sell={sell}
            decExtra={decExtra}
            loading={loading}
          />
        </Box>
      </Box>
      <Box display="flex" flexDirection="row" flexWrap={"wrap"} gap={2}>
        {/* Price Impact Calculator - Separate data source */}
        <PriceImpactCalculatorWrapper />
      </Box>
    </Box>
  );
}
