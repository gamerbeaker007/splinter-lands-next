"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { getRegionBalances } from "@/lib/frontend/land-buildings-data";
import { KeychainKeyTypes } from "@/lib/frontend/splBroadcast";
import {
  isRecipeSpecialized,
  levelInfo,
  recipesForBiome,
  type WorkOrderCatalog,
  type WorkOrderRecipe,
} from "@/lib/shared/buildings/work-order-catalog";
import {
  estimateWorkOrderTime,
  maxEndDateFor,
  maxUsefulTimeCrystals,
  queueWaitHours,
  workOrderOutput,
  workOrderPp,
} from "@/lib/shared/buildings/work-order-estimate";
import { buildPlaceWorkOrderOp } from "@/lib/shared/operations/opBuilders";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { splSymbolNames } from "@/lib/shared/buildings/building-data";
import type { SplBuildingWorkOrder } from "@/types/spl/buildingWorkOrders";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useState } from "react";
import type { BuildingRow } from "./buildingRows";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import GetResourcesDialog from "./GetResourcesDialog";
import TxStatus from "./TxStatus";
import { useTxBroadcast } from "./useTxBroadcast";

interface Props {
  row: BuildingRow;
  player: string;
  catalog: WorkOrderCatalog;
  orders: SplBuildingWorkOrder[];
  timeCrystalPp: number;
  onClose: () => void;
  onPlaced: () => void;
}

export function formatDuration(hours: number): string {
  if (hours <= 0) return "instant";
  const totalMinutes = Math.round(hours * 60);
  const d = Math.floor(totalMinutes / 1440);
  const h = Math.floor((totalMinutes % 1440) / 60);
  const m = totalMinutes % 60;
  return [d ? `${d}d` : "", h ? `${h}h` : "", m || (!d && !h) ? `${m}m` : ""]
    .filter(Boolean)
    .join(" ");
}

const fmt = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 2 });

function ItemIcon({ symbol, size = 22 }: { symbol: string; size?: number }) {
  return (
    <Box
      component="img"
      src={resourceIconUrl(symbol)}
      alt=""
      aria-hidden="true"
      sx={{ width: size, height: size, objectFit: "contain" }}
    />
  );
}

/** Why a recipe can't be picked on this building; null when it can. */
function lockReason(
  recipe: WorkOrderRecipe,
  recipes: WorkOrderRecipe[],
  row: BuildingRow
): string | null {
  if (recipe.unlocksAt > row.level) return `Level ${recipe.unlocksAt}`;
  if (!isRecipeSpecialized(recipe, recipes, row.specializations)) {
    return "Not specialised";
  }
  return null;
}

interface Need {
  key: string;
  symbol: string;
  amount: number;
  /** Paid from the region's resources (so the region balance applies). */
  region: boolean;
}

/** Inputs plus food, with a symbol used twice (e.g. GRAIN) summed into one line. */
function needsOf(recipe: WorkOrderRecipe, qty: number): Need[] {
  const merged = new Map<string, Need>();
  const add = (symbol: string, amount: number, region: boolean) => {
    if (amount <= 0) return;
    const key = `${region ? "LR" : "PB"}:${symbol}`;
    const prev = merged.get(key);
    merged.set(key, {
      key,
      symbol,
      amount: (prev?.amount ?? 0) + amount,
      region,
    });
  };
  for (const input of recipe.inputs) {
    add(input.symbol, input.qty * qty, input.type === "LR");
  }
  add(recipe.foodSymbol, recipe.foodPerUnit * qty, true);
  return [...merged.values()];
}

export default function PlaceWorkOrderDialog({
  row,
  player,
  catalog,
  orders,
  timeCrystalPp,
  onClose,
  onPlaced,
}: Props) {
  const building = catalog[row.shorthand];
  const level = levelInfo(building, row.level);
  const recipes = recipesForBiome(building, row.deed.deed_type);
  const firstEnabled = recipes.find((r) => !lockReason(r, recipes, row));
  const [symbol, setSymbol] = useState(firstEnabled?.symbol ?? "");
  const [qty, setQty] = useState(1);
  const [crystals, setCrystals] = useState(0);
  const [now] = useState(() => Date.now());
  const [getResources, setGetResources] = useState(false);
  const { config } = useLandManagerContext();
  const tx = useTxBroadcast(player, KeychainKeyTypes.active, onPlaced);

  const recipe = recipes.find((r) => r.symbol === symbol);
  const queueFull = !!level && row.openOrders.length >= level.maxQueueSize;
  const safeQty = Math.max(1, Math.floor(qty) || 1);

  const balances = useAsyncData(
    `region-balances|${row.regionUid}`,
    () => getRegionBalances([row.regionUid]),
    { errorMessage: "Failed to load region resources" }
  );
  const regionBalance = balances.data?.[row.regionUid];

  const ppRequired = recipe
    ? workOrderPp(recipe, safeQty, level?.ppDiscount ?? 0)
    : 0;
  const usefulCrystals = maxUsefulTimeCrystals(ppRequired, timeCrystalPp);
  const usedCrystals = Math.min(
    Math.max(0, Math.floor(crystals) || 0),
    usefulCrystals
  );
  const estimate = recipe
    ? estimateWorkOrderTime({
        ppRequired,
        ppPerHour: row.ppPerHour,
        timeCrystals: usedCrystals,
        timeCrystalPp,
        waitHours: queueWaitHours(orders, row.plotId, now),
      })
    : null;

  const taxRate = Number(row.deed.tax_rate ?? 0) || 0;
  const output = workOrderOutput({
    qty: safeQty,
    taxRate,
    rentRate: 0,
    differentRegion: false,
  });

  const needs = recipe ? needsOf(recipe, safeQty) : [];
  // The region overview only lists resources the region holds, so a missing
  // symbol means 0 once the balances are loaded.
  const owned = (need: Need): number | null =>
    need.region && regionBalance ? (regionBalance[need.symbol] ?? 0) : null;
  const short = needs.filter((n) => {
    const have = owned(n);
    return have !== null && have < n.amount;
  });
  const balancesUnknown = !regionBalance;

  const place = () => {
    if (!recipe || !estimate) return;
    return tx.run([
      buildPlaceWorkOrderOp(player, {
        plotId: row.plotId,
        symbol: recipe.symbol,
        qty: safeQty,
        timeCrystals: usedCrystals,
        sourceRegionUid: row.regionUid,
        destRegionUid: row.regionUid,
        maxEndDate: maxEndDateFor(new Date(), estimate.totalHours),
      }),
    ]);
  };

  return (
    <Dialog
      open
      onClose={tx.busy ? undefined : onClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle>
        Work order — {row.name} L{row.level} (plot {row.plotId})
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          {queueFull && (
            <Alert severity="warning">
              Queue is full ({row.openOrders.length}/{level?.maxQueueSize}).
            </Alert>
          )}
          <ToggleButtonGroup
            exclusive
            size="small"
            value={symbol}
            disabled={tx.busy}
            onChange={(_, next: string | null) => next && setSymbol(next)}
            sx={{ flexWrap: "wrap", gap: 0.5 }}
          >
            {recipes.map((r) => {
              const reason = lockReason(r, recipes, row);
              return (
                <ToggleButton
                  key={r.symbol}
                  value={r.symbol}
                  disabled={reason !== null}
                  sx={{
                    flexDirection: "column",
                    textTransform: "none",
                    minWidth: 84,
                    gap: 0.25,
                  }}
                >
                  <ItemIcon symbol={r.symbol} size={32} />
                  <Typography variant="caption" lineHeight={1.1}>
                    {splSymbolNames[r.symbol] ?? r.symbol}
                  </Typography>
                  {reason && (
                    <Typography variant="caption" fontSize={10}>
                      {reason}
                    </Typography>
                  )}
                </ToggleButton>
              );
            })}
          </ToggleButtonGroup>
          <Stack direction="row" spacing={2}>
            <TextField
              size="small"
              type="number"
              label="Quantity"
              value={qty}
              disabled={tx.busy}
              onChange={(e) => setQty(Number(e.target.value))}
              slotProps={{ htmlInput: { min: 1 } }}
              fullWidth
            />
            <TextField
              size="small"
              type="number"
              label={`Time Crystals (max ${usefulCrystals})`}
              value={usedCrystals}
              disabled={tx.busy}
              onChange={(e) =>
                setCrystals(
                  Math.min(
                    usefulCrystals,
                    Math.max(0, Math.floor(Number(e.target.value) || 0))
                  )
                )
              }
              slotProps={{ htmlInput: { min: 0, max: usefulCrystals } }}
              fullWidth
            />
          </Stack>

          <Paper variant="outlined" sx={{ p: 1.5 }}>
            <Stack spacing={1.25}>
              <Stack direction="row" spacing={1} alignItems="center">
                <ItemIcon symbol="TC" />
                <Typography variant="subtitle2">
                  {estimate ? formatDuration(estimate.totalHours) : "–"}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {estimate
                    ? `queue ${formatDuration(estimate.waitHours)} + run ${formatDuration(estimate.runHours)} (estimate)`
                    : "no production power on this plot"}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <ItemIcon symbol={symbol} />
                <Typography variant="subtitle2">
                  {fmt(output.net)} {symbol}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  tax {fmt(output.tax)} ({fmt(taxRate * 100)}%) · transport{" "}
                  {fmt(output.transport)} · rent {fmt(output.rent)}
                </Typography>
              </Stack>
              <Stack spacing={0.5}>
                <Typography variant="caption" color="text.secondary">
                  Needed / in {row.regionUid}
                </Typography>
                <Stack direction="row" gap={1.5} flexWrap="wrap">
                  {needs.map((need) => {
                    const have = owned(need);
                    const color =
                      have === null
                        ? "text.primary"
                        : have >= need.amount
                          ? "success.main"
                          : "error.main";
                    return (
                      <Stack
                        key={need.key}
                        direction="row"
                        spacing={0.5}
                        alignItems="center"
                      >
                        <ItemIcon symbol={need.symbol} size={20} />
                        <Typography variant="body2" sx={{ color }}>
                          {fmt(need.amount)}
                          {have !== null && ` / ${fmt(have)}`}
                        </Typography>
                      </Stack>
                    );
                  })}
                </Stack>
              </Stack>
            </Stack>
          </Paper>
          {short.length > 0 && (
            <Alert severity="warning">
              Not enough in the region: {short.map((s) => s.symbol).join(", ")}.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <TxStatus tx={tx} successText="Work order placed." />
        <Button onClick={onClose} disabled={tx.busy}>
          {tx.confirmed ? "Close" : "Cancel"}
        </Button>
        {!tx.confirmed && short.length > 0 && (
          <Button
            variant="outlined"
            color="warning"
            onClick={() => setGetResources(true)}
            disabled={tx.busy}
          >
            Get resources
          </Button>
        )}
        {!tx.confirmed && (
          <Button
            variant="contained"
            onClick={place}
            disabled={
              tx.busy ||
              !recipe ||
              !estimate ||
              queueFull ||
              balancesUnknown ||
              short.length > 0
            }
          >
            {tx.busy ? "Placing…" : "Place work order"}
          </Button>
        )}
      </DialogActions>
      {getResources && (
        <GetResourcesDialog
          username={player}
          regionUid={row.regionUid}
          needs={short.map((n) => ({ symbol: n.symbol, amount: n.amount }))}
          strategies={config.make_harvestable_strategies}
          onClose={() => setGetResources(false)}
          onDone={() => {
            setGetResources(false);
            balances.refetch();
          }}
        />
      )}
    </Dialog>
  );
}
