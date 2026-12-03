"use client";

import { KeychainKeyTypes } from "@/lib/frontend/splBroadcast";
import { buildSetBuildingPropsOp } from "@/lib/shared/operations/opBuilders";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import TxStatus from "./TxStatus";
import { useTxBroadcast } from "./useTxBroadcast";

interface Props {
  player: string;
  plotIds: number[];
  onClose: () => void;
  onDone: () => void;
}

/** Bulk `sm_set_building_props` for the filtered buildings. */
export default function BulkSettingsDialog({
  player,
  plotIds,
  onClose,
  onDone,
}: Props) {
  const [isRentable, setIsRentable] = useState(false);
  const [rentPercent, setRentPercent] = useState(5);
  const [minItems, setMinItems] = useState(1);
  const [maxItems, setMaxItems] = useState(100000);
  const [maxHours, setMaxHours] = useState(720);
  const tx = useTxBroadcast(player, KeychainKeyTypes.posting, onDone);

  const apply = () =>
    tx.run([
      buildSetBuildingPropsOp(player, {
        plotIds,
        isRentable,
        rentPercent: rentPercent / 100,
        minItemsInWorkOrder: minItems,
        maxItemsInWorkOrder: maxItems,
        maxWorkOrderHours: maxHours,
      }),
    ]);

  return (
    <Dialog
      open
      onClose={tx.busy ? undefined : onClose}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle>Building settings ({plotIds.length} buildings)</DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          <Typography variant="body2" color="text.secondary">
            Current settings can&apos;t be read; these values replace them on
            every filtered building.
          </Typography>
          <FormControlLabel
            control={
              <Switch
                checked={isRentable}
                disabled={tx.busy}
                onChange={(e) => setIsRentable(e.target.checked)}
              />
            }
            label="Rentable"
          />
          <TextField
            size="small"
            type="number"
            label="Rent %"
            value={rentPercent}
            disabled={!isRentable || tx.busy}
            onChange={(e) => setRentPercent(Number(e.target.value))}
            slotProps={{ htmlInput: { min: 0, max: 100, step: 0.1 } }}
          />
          <TextField
            size="small"
            type="number"
            label="Min items per work order"
            value={minItems}
            disabled={tx.busy}
            onChange={(e) => setMinItems(Number(e.target.value))}
          />
          <TextField
            size="small"
            type="number"
            label="Max items per work order"
            value={maxItems}
            disabled={tx.busy}
            onChange={(e) => setMaxItems(Number(e.target.value))}
          />
          <TextField
            size="small"
            type="number"
            label="Max work order hours"
            value={maxHours}
            disabled={tx.busy}
            onChange={(e) => setMaxHours(Number(e.target.value))}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <TxStatus tx={tx} successText="Settings saved." />
        <Button onClick={onClose} disabled={tx.busy}>
          {tx.confirmed ? "Close" : "Cancel"}
        </Button>
        {!tx.confirmed && (
          <Button
            variant="contained"
            onClick={apply}
            disabled={tx.busy || plotIds.length === 0}
          >
            {tx.busy ? "Saving…" : "Apply to all"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
