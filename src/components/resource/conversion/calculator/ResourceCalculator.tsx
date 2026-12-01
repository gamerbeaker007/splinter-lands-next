"use client";

import { ResourcePresets } from "@/components/resource/conversion/calculator/ResourcePresets";
import {
  unpricedResources,
  useResourceConversion,
} from "@/components/resource/conversion/calculator/userResourceConversion";
import { ResourceIconToggleGroup } from "@/components/resource/ResourceIconToggleGroup";
import {
  craftedItemPresets,
  type ResourcePreset,
} from "@/constants/conversion/presets";
import type { BuildingCatalog } from "@/lib/shared/buildings/building-catalog";
import {
  splSymbolNames,
  type AffinityId,
} from "@/lib/shared/buildings/building-data";
import { Mode } from "@/types/mode";
import { Prices } from "@/types/price";
import { Refresh, Sell, ShoppingCart } from "@mui/icons-material";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { useMemo, useState } from "react";
import { FaInfoCircle } from "react-icons/fa";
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

export function ResourceCalculator({
  prices,
  pools,
  loading,
  error,
  fetchPrices,
  catalog,
}: Props) {
  const [affinity, setAffinity] = useState<AffinityId>("life");
  const [baseOnly, setBaseOnly] = useState(true);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  // Unticked: anything with its own trade hub pool (planks, bars, stones,
  // foods) is bought as-is instead of being broken down.
  const presetsFor = (nextAffinity: AffinityId, nextBaseOnly: boolean) =>
    craftedItemPresets(
      catalog,
      nextAffinity,
      nextBaseOnly ? undefined : new Set(pools)
    );
  const presets = useMemo(
    () =>
      craftedItemPresets(
        catalog,
        affinity,
        baseOnly ? undefined : new Set(pools)
      ),
    [catalog, affinity, baseOnly, pools]
  );
  const [resourcesInput, setResourcesInput] = useState<Record<string, number>>(
    {}
  );
  const [mode, setMode] = useState<Mode>("buy");
  const [decExtra, setDecExtra] = useState(0);
  const [selectedResources, setSelectedResources] = useState<string[]>([]);
  const { dec_total, sps_amount } = useResourceConversion(
    mode,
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

  const applyPreset = (preset: ResourcePreset) => {
    setActivePreset(preset.name);
    setResourcesInput(preset.input);
    setSelectedResources(
      Object.keys(preset.input).filter((res) => preset.input[res] !== 0)
    );
    setDecExtra(preset.decExtra);
  };

  // Re-apply the chosen preset with the new recipe settings.
  const changeSettings = (nextAffinity: AffinityId, nextBaseOnly: boolean) => {
    setAffinity(nextAffinity);
    setBaseOnly(nextBaseOnly);
    const preset = activePreset
      ? presetsFor(nextAffinity, nextBaseOnly).find(
          (p) => p.name === activePreset
        )
      : undefined;
    if (preset) applyPreset(preset);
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
        <Stack
          display="flex"
          justifyContent="center"
          alignItems="center"
          gap={2}
        >
          <ToggleButtonGroup
            value={mode}
            exclusive
            onChange={(_, newMode) => {
              if (newMode) {
                setMode(newMode);
              }
            }}
          >
            <ToggleButton value="buy">
              <ShoppingCart sx={{ mr: 1 }} />
              Buy
            </ToggleButton>
            <ToggleButton value="sell">
              <Sell sx={{ mr: 1 }} />
              Sell
            </ToggleButton>
          </ToggleButtonGroup>

          <Button
            size="small"
            variant="outlined"
            startIcon={<Refresh />}
            onClick={() => fetchPrices()}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh Prices"}
          </Button>
        </Stack>

        <ResourcePresets
          presets={presets}
          affinity={affinity}
          onAffinityChange={(next) => changeSettings(next, baseOnly)}
          onSelect={applyPreset}
          onClear={clear}
        />
        <Box display="flex" justifyContent="center">
          <Tooltip
            title="Ticked: presets break every input down to base resources. Unticked: inputs with their own trade hub pool (planks, bars, elemental stones and foods) are bought as-is."
            placement="top"
          >
            <FormControlLabel
              control={
                <Checkbox
                  checked={baseOnly}
                  onChange={(event) =>
                    changeSettings(affinity, event.target.checked)
                  }
                />
              }
              label="Base resources only"
            />
          </Tooltip>
        </Box>

        {error && (
          <Alert severity="error">
            <AlertTitle>Error</AlertTitle>
            Failed to fetch prices: {error}
          </Alert>
        )}
        {missing.length > 0 && (
          <Alert severity="warning">
            No trade hub price for {missing.map(label).join(", ")}: the pool is
            missing or has no liquidity. Deselect it to see a total.
          </Alert>
        )}

        <Box>
          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
            Select resources
          </Typography>
          <ResourceIconToggleGroup
            label="Calculator resources"
            options={resources.map((resource) => ({
              value: resource,
              resource,
              label: label(resource),
              image: resourceIconSrc(resource),
            }))}
            value={selectedResources}
            onChange={(value) => {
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
            dec={dec_total}
            sps={sps_amount}
            decExtra={decExtra}
            loading={loading}
          />
        </Box>

        <Alert
          severity="info"
          icon={<FaInfoCircle />}
          sx={{
            mt: 2,
            mb: 2,
            whiteSpace: "pre-line",
            borderRadius: 2,
            fontSize: "0.9rem",
            maxWidth: 600,
          }}
        >
          <AlertTitle sx={{ fontWeight: "bold" }}>Info</AlertTitle>
          Trade Hub prices, including AURA, include the 10% fee in the
          calculations.
        </Alert>
      </Box>
      <Box display="flex" flexDirection="row" flexWrap={"wrap"} gap={2}>
        {/* Price Impact Calculator - Separate data source */}
        <PriceImpactCalculatorWrapper />
      </Box>
    </Box>
  );
}
