"use client";

import { playerPoolStanding, prepareTradeHubPools } from "./poolRankings";
import { formatFixed, formatNumber } from "@/lib/formatters";
import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import { Box, Card, Stack, Tooltip, Typography } from "@mui/material";

type Props = {
  pool: ReturnType<typeof prepareTradeHubPools>[number];
  player: string;
};

export function PlayerPoolSummaryCard({ pool, player }: Props) {
  const resourceIcon = resourceIconSrc(pool.resource);
  const decIcon = resourceIconSrc("DEC");
  const { position, rank } = playerPoolStanding(
    pool.positions,
    pool.ranked,
    player
  );
  // A player outside the pool has nothing to show.
  if (!position) return null;
  const card = (
    <Card
      variant="outlined"
      role="group"
      aria-label={`${pool.token} pool`}
      sx={{ p: 1.5, minWidth: 160, flex: 1, position: "relative" }}
      tabIndex={0}
    >
      {resourceIcon ? (
        <Box
          component="img"
          src={resourceIcon}
          alt=""
          sx={{
            width: 64,
            height: 64,
            objectFit: "contain",
            position: "absolute",
            right: 40,
            top: "50%",
            transform: "translateY(-50%)",
            opacity: 0.5,
            pointerEvents: "none",
          }}
        />
      ) : (
        <Typography variant="caption">{pool.resource}</Typography>
      )}
      <Box
        display="grid"
        gridTemplateColumns="auto 1fr"
        columnGap={1}
        sx={{ fontVariantNumeric: "tabular-nums", position: "relative" }}
      >
        <Typography variant="body2">Position:</Typography>
        <Typography variant="body2" textAlign="right">
          {rank === null ? "Unranked" : `#${rank}`}
        </Typography>
        <Typography variant="body2">Share:</Typography>
        <Typography variant="body2" textAlign="right">
          {formatFixed(position.share_percentage, 3)}%
        </Typography>
      </Box>
    </Card>
  );

  return (
    <Box display="flex">
      <Tooltip
        describeChild
        title={
          <Stack spacing={0.5}>
            <Stack direction="row" spacing={1} alignItems="center">
              {resourceIcon && (
                <Box
                  component="img"
                  src={resourceIcon}
                  alt=""
                  sx={{ width: 18, height: 18, objectFit: "contain" }}
                />
              )}
              <span>
                {pool.resource}: {formatNumber(position.resource_quantity)}
              </span>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              {decIcon && (
                <Box
                  component="img"
                  src={decIcon}
                  alt=""
                  sx={{ width: 18, height: 18, objectFit: "contain" }}
                />
              )}
              <span>DEC: {formatNumber(position.dec_quantity)}</span>
            </Stack>
          </Stack>
        }
      >
        {card}
      </Tooltip>
    </Box>
  );
}
