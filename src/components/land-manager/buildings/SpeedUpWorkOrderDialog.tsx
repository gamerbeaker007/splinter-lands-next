"use client";

import { resourceName } from "@/components/resource/ResourceLabel";
import { formatHours, formatInt, formatNumber } from "@/lib/formatters";
import {
  hoursBetweenMs,
  maxUsefulTimeCrystals,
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
  onClose,
  onDone,
}: Props) {
  const [now] = useState(() => Date.now());
  const [orderId, setOrderId] = useState(row.ownOpenOrders[0]?.id ?? null);
  const [crystals, setCrystals] = useState(0);
  const tx = useTxBroadcast(player, onDone);

  const order = row.ownOpenOrders.find((o) => o.id === orderId) ?? null;
  const index = order ? row.queue.indexOf(order) : -1;
  const ahead = index > 0 ? row.queue[index - 1] : null;
  const remainingPp = order ? remainingOrderPp(order, row.ppPerHour, now) : 0;
  const maxCrystals = maxUsefulTimeCrystals(remainingPp, row.timeCrystalPp);
  const used = Math.min(maxCrystals, Math.max(0, Math.floor(crystals) || 0));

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

  const speedUp = () => {
    if (!order || used <= 0) return;
    return tx.run([
      buildSpeedUpWorkOrderOp(player, {
        workOrderId: order.id,
        timeCrystals: used,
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
          <TextField
            size="small"
            type="number"
            label={`Time Crystals (max ${maxCrystals})`}
            value={used}
            disabled={tx.busy || !order}
            onChange={(e) => setCrystals(Number(e.target.value))}
            slotProps={{ htmlInput: { min: 0, max: maxCrystals } }}
          />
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
            disabled={tx.busy || !order || used <= 0}
          >
            {tx.busy ? "Sending…" : "Speed up"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
