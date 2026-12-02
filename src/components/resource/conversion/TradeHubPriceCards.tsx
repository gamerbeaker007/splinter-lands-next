"use client";

import {
  resourceIconSrc,
  tradeHubResources,
} from "@/components/resource/conversion/calculator/calculatorResources";
import { splSymbolNames } from "@/lib/shared/buildings/building-data";
import { groupResources } from "@/lib/shared/resourceGroups";
import { calcDECPrice } from "@/lib/shared/costCalc";
import { Prices } from "@/types/price";
import { Box, Paper, Skeleton, Typography } from "@mui/material";

const formatDec = (value: number) =>
  value >= 100
    ? value.toFixed(1)
    : value >= 1
      ? value.toFixed(3)
      : value.toPrecision(3);

/**
 * One compact card per trade hub pool: the DEC to buy and the DEC received
 * for selling 1 unit, trade hub fee included (same math as the calculator).
 * A pool without liquidity shows "—".
 */
export function TradeHubPriceCards({
  prices,
  pools,
  loading,
}: {
  prices: Prices | null;
  pools: readonly string[];
  loading: boolean;
}) {
  if (!prices) {
    return loading ? <Skeleton variant="rounded" height={96} /> : null;
  }

  return (
    <Box mb={2}>
      {groupResources(tradeHubResources(pools)).map((group) => (
        <Box key={group.id} mb={1.5}>
          <Typography variant="subtitle2" color="text.secondary" mb={0.5}>
            {group.label}
          </Typography>
          <Box
            display="grid"
            gridTemplateColumns="repeat(auto-fill, minmax(104px, 1fr))"
            gap={1}
          >
            {group.symbols.map((symbol) => (
              <Paper
                key={symbol}
                variant="outlined"
                sx={{
                  overflow: "hidden",
                  textAlign: "center",
                  opacity: Number.isFinite(prices[symbol]) ? 1 : 0.6,
                }}
              >
                <Box px={0.5} pt={0.75} pb={0.5}>
                  {resourceIconSrc(symbol) && (
                    <Box
                      component="img"
                      src={resourceIconSrc(symbol)}
                      alt=""
                      sx={{ width: 28, height: 28, objectFit: "contain" }}
                    />
                  )}
                  <Typography variant="caption" display="block" noWrap>
                    {splSymbolNames[symbol] ?? symbol}
                  </Typography>
                </Box>
                <Box
                  display="grid"
                  gridTemplateColumns="1fr 1fr"
                  borderTop={1}
                  borderColor="divider"
                >
                  {(["buy", "sell"] as const).map((mode) => (
                    <Box
                      key={mode}
                      py={0.25}
                      borderLeft={mode === "sell" ? 1 : 0}
                      borderColor="divider"
                    >
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                        lineHeight={1.2}
                      >
                        {mode === "buy" ? "Buy" : "Sell"}
                      </Typography>
                      <Typography variant="caption" fontWeight="bold">
                        {Number.isFinite(prices[symbol])
                          ? formatDec(calcDECPrice(mode, symbol, 1, prices))
                          : "—"}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Paper>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
