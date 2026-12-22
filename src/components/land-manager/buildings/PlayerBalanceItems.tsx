"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { getWalletTokenBalances } from "@/lib/frontend/land-data";
import { formatCompactNumber, formatNumber } from "@/lib/formatters";
import { playerBalanceItems } from "@/lib/shared/buildings/player-balance-items";
import type { WorkOrderCatalog } from "@/lib/shared/buildings/work-order-catalog";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { Inventory2Outlined } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  CardActionArea,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import { useMemo, useState } from "react";

function ItemIcon({ symbol, size = 20 }: { symbol: string; size?: number }) {
  return (
    <Box
      component="img"
      src={resourceIconUrl(symbol)}
      alt=""
      aria-hidden="true"
      sx={{ width: size, height: size, objectFit: "contain", flexShrink: 0 }}
    />
  );
}

/**
 * One card for every player-balance item a building makes or a construction
 * takes (blueprints, wagon kits, potions, ...): hover lists the ones held,
 * click opens the full overview.
 */
export default function PlayerBalanceItems({
  catalog,
  username,
  refreshKey = 0,
}: {
  catalog: WorkOrderCatalog;
  username: string;
  refreshKey?: number;
}) {
  const items = useMemo(() => playerBalanceItems(catalog), [catalog]);
  const [open, setOpen] = useState(false);
  const { data, loading, error } = useAsyncData(
    username ? `buildings|pb-items|${username}|${refreshKey}` : null,
    () =>
      getWalletTokenBalances(
        username,
        items.map((entry) => entry.symbol)
      ),
    { errorMessage: "Failed to load your player balance items" }
  );
  // Balances come back keyed in upper case.
  const amount = (symbol: string) => data?.[symbol.toUpperCase()] ?? 0;
  const held = items.filter((entry) => amount(entry.symbol) > 0);

  const card = (
    <CardActionArea
      onClick={() => setOpen(true)}
      sx={{ width: "auto", borderRadius: 1 }}
      aria-label="Player balance items"
    >
      <Paper
        variant="outlined"
        sx={{
          px: 1.25,
          py: 0.75,
          minWidth: 110,
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        <Inventory2Outlined fontSize="small" color="action" />
        <Box>
          <Typography variant="caption" color="text.secondary" display="block">
            Items
          </Typography>
          <Typography variant="body2" fontWeight="bold">
            {loading && !data ? (
              <CircularProgress size={12} />
            ) : error ? (
              "—"
            ) : (
              `${held.length} held`
            )}
          </Typography>
        </Box>
      </Paper>
    </CardActionArea>
  );

  return (
    <>
      <Tooltip
        placement="top"
        title={
          <Stack spacing={0.5} sx={{ py: 0.5 }}>
            <Typography variant="caption" fontWeight={700}>
              Player balance items
            </Typography>
            {error ? (
              <Typography variant="caption">{error}</Typography>
            ) : held.length === 0 ? (
              <Typography variant="caption">
                {data ? "None held." : "Loading…"}
              </Typography>
            ) : (
              held.map((entry) => (
                <Stack
                  key={entry.symbol}
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  gap={1.5}
                >
                  <Stack direction="row" alignItems="center" gap={0.75}>
                    <ItemIcon symbol={entry.symbol} size={18} />
                    <Typography variant="caption">{entry.name}</Typography>
                  </Stack>
                  <Typography variant="caption" fontWeight={700}>
                    {formatCompactNumber(amount(entry.symbol))}
                  </Typography>
                </Stack>
              ))
            )}
            <Typography variant="caption" color="text.secondary">
              Click for every craftable item.
            </Typography>
          </Stack>
        }
      >
        {card}
      </Tooltip>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Player balance items</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={1}>
            Items buildings make into your player balance (not a region), and
            the blueprints and permits constructions take.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell>
                <TableCell align="right">Held</TableCell>
                <TableCell>Made in</TableCell>
                <TableCell>Used for</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {[...items]
                .sort(
                  (a, b) =>
                    Number(amount(b.symbol) > 0) - Number(amount(a.symbol) > 0)
                )
                .map((entry) => (
                  <TableRow
                    key={entry.symbol}
                    sx={{ opacity: amount(entry.symbol) > 0 ? 1 : 0.6 }}
                  >
                    <TableCell>
                      <Stack direction="row" alignItems="center" gap={1}>
                        <ItemIcon symbol={entry.symbol} />
                        <Typography variant="body2">{entry.name}</Typography>
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      {data
                        ? formatNumber(amount(entry.symbol), {
                            maximumFractionDigits: 3,
                          })
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {entry.madeIn.join(", ") || "—"}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {entry.usedFor.join(", ") || "—"}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
