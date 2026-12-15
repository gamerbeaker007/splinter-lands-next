"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { loadStakedAssets } from "@/lib/frontend/player-data";
import {
  BUILDING_HOURS_DEFAULT,
  BUILDING_HOURS_MAX,
  BUILDING_HOURS_MIN,
  BUILDING_ITEMS_MAX,
  BUILDING_ITEMS_MIN,
  BUILDING_RENT_PERCENT_DEFAULT,
  BUILDING_RENT_PERCENT_MAX,
  buildingSettingsIssues,
  buildingSettingsWarning,
} from "@/lib/shared/buildings/building-settings";
import { isBorrowedCard } from "@/lib/shared/buildings/building-staking-rules";
import { buildSetBuildingPropsOp } from "@/lib/shared/operations/opBuilders";
import {
  Alert,
  Box,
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
import type { BuildingRow } from "./buildingRows";
import TxStatus from "./TxStatus";
import { useTxBroadcast } from "./useTxBroadcast";

interface Props {
  player: string;
  /** The player's own buildings to set; the first one's settings start the form. */
  buildings: BuildingRow[];
  /** The building's name, when the dialog is for one building (row menu). */
  title?: string;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Bulk `sm_set_building_props` for the filtered buildings, checked the way
 * SPL's settings screen checks it (`building-settings.ts`), plus SPL's rule
 * that a building with delegated or rented workers can't be made rentable.
 */
export default function BulkSettingsDialog({
  player,
  buildings,
  title,
  onClose,
  onDone,
}: Props) {
  const plotIds = buildings.map((b) => b.plotId);
  const initial = buildings[0]?.settings ?? null;
  const [isRentable, setIsRentable] = useState(initial?.is_rentable ?? false);
  const [rentPercent, setRentPercent] = useState(
    initial
      ? Math.round(initial.rent_percent * 1000) / 10
      : BUILDING_RENT_PERCENT_DEFAULT
  );
  const [minItems, setMinItems] = useState(
    initial?.min_items_in_work_order ?? BUILDING_ITEMS_MIN
  );
  const [maxItems, setMaxItems] = useState(
    initial?.max_items_in_work_order ?? BUILDING_ITEMS_MAX
  );
  const [maxHours, setMaxHours] = useState(
    initial?.max_work_order_hours ?? BUILDING_HOURS_DEFAULT
  );
  const tx = useTxBroadcast(player, onDone);

  const input = {
    isRentable,
    rentPercent,
    minItems,
    maxItems,
    maxHours,
  };
  const issues = buildingSettingsIssues(input);
  const warning = buildingSettingsWarning(input);
  // Making a building rentable: its workers must all be the player's own.
  const becomingRentable = isRentable
    ? buildings.filter((b) => !b.settings?.is_rentable)
    : [];
  const workerCheck = useAsyncData(
    becomingRentable.length > 0
      ? `rentable-workers|${becomingRentable.map((b) => b.plotId).join(",")}`
      : null,
    async () => {
      const blocked = await Promise.all(
        becomingRentable.map(async (b) => {
          if (!b.deed) return b;
          const assets = await loadStakedAssets(player, b.deed.deed_uid);
          return (assets.cards ?? []).some((card) =>
            isBorrowedCard({ owner: card.player }, player)
          )
            ? b
            : null;
        })
      );
      return blocked.filter((b): b is BuildingRow => b !== null);
    },
    { errorMessage: "Could not check the workers of the buildings" }
  );
  const withBorrowed = workerCheck.data ?? [];
  const rentableBlocked = workerCheck.error ? becomingRentable : withBorrowed;
  const blocked = issues.length > 0 || workerCheck.loading;

  const apply = () => {
    const makeOperation = (plotIds: number[], rentable: boolean) =>
      buildSetBuildingPropsOp(player, {
        plotIds,
        isRentable: rentable,
        rentPercent: rentPercent / 100,
        minItemsInWorkOrder: minItems,
        maxItemsInWorkOrder: maxItems,
        maxWorkOrderHours: maxHours,
      });
    const operations: [string, object][] = [];
    if (isRentable) {
      const blockedPlotIds = new Set(
        rentableBlocked.map((building) => building.plotId)
      );
      const allowed = plotIds.filter((plotId) => !blockedPlotIds.has(plotId));
      const skipped = plotIds.filter((plotId) => blockedPlotIds.has(plotId));
      if (allowed.length > 0) operations.push(makeOperation(allowed, true));
      if (skipped.length > 0) operations.push(makeOperation(skipped, false));
    } else {
      operations.push(makeOperation(plotIds, false));
    }
    return tx.run(operations);
  };

  return (
    <Dialog
      open
      onClose={tx.busy ? undefined : onClose}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle>
        Building settings —{" "}
        {title ??
          `${plotIds.length} building${plotIds.length === 1 ? "" : "s"}`}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          <Typography variant="body2" color="text.secondary">
            {title
              ? "These values replace this building's settings."
              : "Starts from the first building's settings; these values replace the settings of every filtered building."}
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
            slotProps={{
              htmlInput: { min: 0, max: BUILDING_RENT_PERCENT_MAX, step: 0.1 },
            }}
          />
          <TextField
            size="small"
            type="number"
            label="Min items per work order"
            value={minItems}
            disabled={tx.busy}
            onChange={(e) => setMinItems(Number(e.target.value))}
            slotProps={{
              htmlInput: { min: BUILDING_ITEMS_MIN, max: BUILDING_ITEMS_MAX },
            }}
          />
          <TextField
            size="small"
            type="number"
            label="Max items per work order"
            value={maxItems}
            disabled={tx.busy}
            onChange={(e) => setMaxItems(Number(e.target.value))}
            slotProps={{
              htmlInput: { min: BUILDING_ITEMS_MIN, max: BUILDING_ITEMS_MAX },
            }}
          />
          <TextField
            size="small"
            type="number"
            label="Max work order hours"
            value={maxHours}
            disabled={tx.busy}
            onChange={(e) => setMaxHours(Number(e.target.value))}
            helperText={`${BUILDING_HOURS_MIN} to ${BUILDING_HOURS_MAX.toLocaleString()} (one year)`}
            slotProps={{
              htmlInput: { min: BUILDING_HOURS_MIN, max: BUILDING_HOURS_MAX },
            }}
          />
          {issues.length > 0 && (
            <Alert severity="error">
              SPL would refuse these settings:
              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                {issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </Box>
            </Alert>
          )}
          {isRentable && rentableBlocked.length > 0 && (
            <Alert severity="warning">
              {workerCheck.error ? `${workerCheck.error} ` : ""}
              Rentable will stay off for{" "}
              {rentableBlocked
                .map((b) => `${b.name} (plot ${b.plotId})`)
                .join(", ")}{" "}
              {workerCheck.error
                ? "because their card ownership could not be verified."
                : "because they contain delegated or rented cards."}{" "}
              Other settings will still be applied.
            </Alert>
          )}
          {workerCheck.loading && (
            <Typography variant="caption" color="text.secondary">
              Checking the workers before renting out…
            </Typography>
          )}
          {warning && <Alert severity="warning">{warning}</Alert>}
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
            disabled={tx.busy || plotIds.length === 0 || blocked}
          >
            {tx.busy ? "Saving…" : title ? "Apply" : "Apply to all"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
