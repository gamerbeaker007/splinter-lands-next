"use client";

import { useTradeHubPrices } from "@/hooks/useTradeHubPrices";
import type { BuildingCatalog } from "@/lib/shared/buildings/building-catalog";
import { Box } from "@mui/material";
import { ResourceCalculator } from "./calculator/ResourceCalculator";
import { ResourceFactorSection } from "./factor/ResourceFactorSection";
import { TradeHubPriceCards } from "./TradeHubPriceCards";

export function ConversionPage({ catalog }: { catalog: BuildingCatalog }) {
  const { prices, pools, loading, error, fetchPrices } = useTradeHubPrices();

  return (
    <Box mt={2} mb={4}>
      <TradeHubPriceCards prices={prices} pools={pools} loading={loading} />
      <ResourceCalculator
        prices={prices}
        pools={pools}
        loading={loading}
        error={error}
        fetchPrices={() => fetchPrices()}
        catalog={catalog}
      />
      <ResourceFactorSection />
    </Box>
  );
}
