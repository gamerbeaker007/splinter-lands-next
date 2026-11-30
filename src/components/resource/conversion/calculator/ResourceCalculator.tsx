"use client";

import { ResourcePresets } from "@/components/resource/conversion/calculator/ResourcePresets";
import { useResourceConversion } from "@/components/resource/conversion/calculator/userResourceConversion";
import { ResourceIconToggleGroup } from "@/components/resource/ResourceIconToggleGroup";
import { PresetName, RESOURCE_PRESETS } from "@/constants/conversion/presets";
import {
  CALCULATOR_RESOURCES,
  CalculatorResource,
} from "@/constants/resource/resource";
import { usePrices } from "@/hooks/usePrices";
import { Mode } from "@/types/mode";
import { Refresh, Sell, ShoppingCart } from "@mui/icons-material";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { FaInfoCircle } from "react-icons/fa";
import { PriceImpactCalculatorWrapper } from "../swap/PriceImpactCalculatorWrapper";
import { ResourceInput } from "./ResourceInput";
import { ResourceOutput } from "./resourceOutput";

export const EMPTY_RESOURCE_INPUT: Record<CalculatorResource, number> =
  Object.fromEntries(CALCULATOR_RESOURCES.map((r) => [r, 0])) as Record<
    CalculatorResource,
    number
  >;

export function ResourceCalculator() {
  const [resourcesInput, setResourcesInput] =
    useState<Record<CalculatorResource, number>>(EMPTY_RESOURCE_INPUT);

  const [mode, setMode] = useState<Mode>("buy");
  const [decExtra, setDecExtra] = useState(0);
  const [selectedResources, setSelectedResources] = useState<
    CalculatorResource[]
  >([]);
  const { prices, loading, error, fetchPrices } = usePrices();
  const { dec_total, sps_amount } = useResourceConversion(
    mode,
    resourcesInput,
    selectedResources,
    decExtra,
    prices
  );

  const handleChange = (resource: CalculatorResource, value: number) => {
    setResourcesInput((prev) => ({ ...prev, [resource]: value }));
    setDecExtra(0);
  };

  const applyPreset = (preset: PresetName) => {
    const { input, decExtra } = RESOURCE_PRESETS[preset];
    setResourcesInput(input);
    setSelectedResources(
      CALCULATOR_RESOURCES.filter((res) => input[res] !== 0)
    );
    setDecExtra(decExtra);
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

        <ResourcePresets onSelect={applyPreset} />

        {error && (
          <Alert severity="error">
            <AlertTitle>Error</AlertTitle>
            Failed to fetch prices: {error}
          </Alert>
        )}
        {prices &&
          !Number.isFinite(prices.AURA) &&
          selectedResources.includes("AURA") && (
            <Alert severity="warning">
              AURA price is unavailable: its trade hub pool has no liquidity.
            </Alert>
          )}

        <Box>
          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
            Select resources
          </Typography>
          <ResourceIconToggleGroup
            label="Calculator resources"
            options={CALCULATOR_RESOURCES.map((resource) => ({
              value: resource,
              resource,
              label: resource,
            }))}
            value={selectedResources}
            onChange={(value) => {
              setSelectedResources(value);
              setDecExtra(0);
            }}
          />
        </Box>
        <Box display="flex" flexWrap="wrap" gap={2} alignItems="center">
          {CALCULATOR_RESOURCES.filter((res) =>
            selectedResources.includes(res)
          ).map((res) => (
            <Box key={res} display="flex" alignItems="center">
              <ResourceInput
                resource={res}
                value={resourcesInput[res]}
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
