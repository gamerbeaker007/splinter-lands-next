"use client";

import { splSymbolNames } from "@/lib/shared/buildings/building-data";
import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import { Box, Stack, Typography } from "@mui/material";

/** Display name of a resource symbol ("Ulana Seeds"), else the symbol. */
export function resourceName(symbol: string): string {
  return splSymbolNames[symbol] ?? symbol;
}

export function ResourceIconImage({
  symbol,
  size = 20,
}: {
  symbol: string;
  size?: number;
}) {
  const src = resourceIconSrc(symbol);
  if (!src) return null;
  return (
    <Box
      component="img"
      src={src}
      alt=""
      sx={{ width: size, height: size, objectFit: "contain", flexShrink: 0 }}
    />
  );
}

/** Icon plus name, for dropdown options and chips. */
export function ResourceLabel({
  symbol,
  size = 20,
}: {
  symbol: string;
  size?: number;
}) {
  return (
    <Stack direction="row" gap={1} alignItems="center" minWidth={0}>
      <ResourceIconImage symbol={symbol} size={size} />
      <Typography variant="body2" noWrap>
        {resourceName(symbol)}
      </Typography>
    </Stack>
  );
}
