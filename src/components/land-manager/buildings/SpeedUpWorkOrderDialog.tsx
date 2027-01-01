"use client";

import { resourceName } from "@/components/resource/ResourceLabel";
import { formatHours, formatInt, formatNumber } from "@/lib/formatters";
import { useAsyncData } from "@/hooks/useAsyncData";
import { getTimeCrystalBalance } from "@/lib/frontend/land-data";
import {
  hoursBetweenMs,
  maxSpendableTimeCrystals,
  MS_PER_HOUR,
  remainingOrderPp,
} from "@/lib/shared/buildings/work-order-estimate";
import { buildSpeedUpWorkOrderOp } from "@/lib/shared/operations/opBuilders";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useState } from "react";
import type { BuildingRow } from "./buildingRows";
import TxStatus from "./TxStatus";
import { useTxBroadcast } from "./useTxBroadcast";

interface Props {
  row: BuildingRow;
  player: string;
  /** Order to preselect; the first open one by default. */
  initialOrderId?: number;
  onClose: () => void;
  onDone: () => void;
}

/**
 * `sm_speed_up_work_order` for one of the player's own unfinished orders on
 * this building. Time Crystals pay PP; the order still ends no sooner than
 * the order ahead of it in the queue.
 */
export default function SpeedUpWorkOrderDialog({
  row,
  player,
  initialOrderId,
  onClose,
  onDone,
}: Props) {
  const [now] = useState(() => Date.now());
  const [orderId, setOrderId] = useState(
    initialOrderId ?? row.ownOpenOrders[0]?.id ?? null
  );
  const [crystals, setCrystals] = useState(0);
  const [checkingBalance, setCheckingBalance] = useState(false);
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const tx = useTxBroadcast(player, onDone);
  const balance = useAsyncData(
    `time-crystal-balance|${player}`,
    () => getTimeCrystalBalance(player),
    {
      errorMessage: "Failed to load Time Crystal balance",
      keepPreviousData: false,
    }
  );

  const order = row.ownOpenOrders.find((o) => o.id === orderId) ?? null;
  const index = order ? row.queue.indexOf(order) : -1;
  const ahead = index > 0 ? row.queue[index - 1] : null;
  const remainingPp = order ? remainingOrderPp(order, row.ppPerHour, now) : 0;
  const maxSpend = maxSpendableTimeCrystals(
    remainingPp,
    row.timeCrystalPp,
    balance.data
  );
  const used = Math.min(maxSpend, Math.max(0, Math.floor(crystals) || 0));

  const hoursLeft = order ? hoursBetweenMs(now, Date.parse(order.end_date)) : 0;
  const savedHours =
    row.ppPerHour > 0
      ? Math.min(remainingPp, used * row.timeCrystalPp) / row.ppPerHour
      : 0;
  // Never before the order ahead ends (queue rule).
  const floorHours = ahead
    ? hoursBetweenMs(now, Date.parse(ahead.end_date))
    : 0;
  const newHours = Math.max(floorHours, hoursLeft - savedHours);

  const speedUp = async () => {
    if (!order || used <= 0 || balance.data === undefined) return;
    setCheckingBalance(true);
    setBalanceError(null);
    try {
      const currentBalance = await getTimeCrystalBalance(player);
      balance.mutate(currentBalance);
      if (used > Math.floor(currentBalance)) {
        setBalanceError(
          `You have ${formatNumber(currentBalance)} Time Crystals, but selected ${used}.`
        );
        return;
      }
      const success = await tx.run([
        buildSpeedUpWorkOrderOp(player, {
          workOrderId: order.id,
          timeCrystals: used,
        }),
      ]);
      if (success) await balance.refetch({ silent: true });
    } catch (error) {
      setBalanceError(
        `Could not verify your Time Crystal balance: ${
          error instanceof Error ? error.message : "unknown error"
        }`
      );
    } finally {
      setCheckingBalance(false);
    }
  };

  return (
    <Dialog
      open
      onClose={tx.busy ? undefined : onClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle>
        Speed up — {row.name} L{row.level} (plot {row.plotId})
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={orderId}
            disabled={tx.busy}
            onChange={(_, next: number | null) => {
              if (next === null) return;
              setOrderId(next);
              setCrystals(0);
            }}
            sx={{ flexWrap: "wrap", gap: 0.5 }}
          >
            {row.ownOpenOrders.map((o) => (
              <ToggleButton
                key={o.id}
                value={o.id}
                sx={{
                  flexDirection: "column",
                  textTransform: "none",
                  gap: 0.25,
                }}
              >
                <Box
                  component="img"
                  src={resourceIconUrl(o.item_symbol)}
                  alt=""
                  aria-hidden="true"
                  sx={{ width: 32, height: 32, objectFit: "contain" }}
                />
                <Typography variant="caption" lineHeight={1.1}>
                  {resourceName(o.item_symbol)} ×{" "}
                  {formatNumber(o.total_quantity)}
                </Typography>
                <Typography variant="caption" fontSize={10}>
                  #{o.id} ·{" "}
                  {formatHours((Date.parse(o.end_date) - now) / MS_PER_HOUR)}{" "}
                  left
                </Typography>
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Stack direction="row" spacing={1} alignItems="flex-start">
            <TextField
              size="small"
              type="number"
              label={`Time Crystals (max ${maxSpend})`}
              value={used}
              disabled={
                tx.busy ||
                checkingBalance ||
                !order ||
                balance.loading ||
                balance.data === undefined ||
                balance.error !== null
              }
              onChange={(e) =>
                setCrystals(
                  Math.min(
                    maxSpend,
                    Math.max(0, Math.floor(Number(e.target.value) || 0))
                  )
                )
              }
              slotProps={{ htmlInput: { min: 0, max: maxSpend } }}
              fullWidth
            />
            <Button
              onClick={() => setCrystals(maxSpend)}
              disabled={
                tx.busy ||
                checkingBalance ||
                !order ||
                maxSpend === 0 ||
                balance.loading ||
                balance.error !== null
              }
              sx={{ mt: 0.5 }}
            >
              Max
            </Button>
          </Stack>
          {balance.data !== undefined && (
            <Typography variant="caption" color="text.secondary">
              Owned: {formatNumber(balance.data)} TC
            </Typography>
          )}
          {balance.loading && (
            <Typography variant="caption" color="text.secondary">
              Checking Time Crystal balance…
            </Typography>
          )}
          {(balance.error || balanceError) && (
            <Typography variant="body2" color="error">
              {balance.error ?? balanceError}
            </Typography>
          )}
          {order && (
            <Typography variant="body2" color="text.secondary">
              {formatInt(remainingPp)} PP left ({formatHours(hoursLeft)}).{" "}
              {used > 0 &&
                `With ${used} crystal${used === 1 ? "" : "s"} it ends in about ${formatHours(newHours)}${
                  ahead && newHours === floorHours
                    ? ", when the order ahead of it ends"
                    : ""
                }.`}
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <TxStatus tx={tx} successText="Work order sped up." />
        <Button onClick={onClose} disabled={tx.busy}>
          {tx.confirmed ? "Close" : "Cancel"}
        </Button>
        {!tx.confirmed && (
          <Button
            variant="contained"
            onClick={speedUp}
            disabled={
              tx.busy ||
              checkingBalance ||
              !order ||
              used <= 0 ||
              balance.data === undefined ||
              balance.error !== null
            }
          >
            {checkingBalance
              ? "Checking balance…"
              : tx.busy
                ? "Sending…"
                : "Speed up"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
