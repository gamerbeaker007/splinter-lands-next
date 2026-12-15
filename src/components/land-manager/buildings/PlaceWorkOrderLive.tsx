"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { getLiveBuildingPlot } from "@/lib/frontend/land-buildings-data";
import type { WorkOrderCatalog } from "@/lib/shared/buildings/work-order-catalog";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
} from "@mui/material";
import { type BuildingRow, targetFromRow, withSettings } from "./buildingRows";
import PlaceWorkOrderDialog from "./PlaceWorkOrderDialog";

interface Props {
  row: BuildingRow;
  player: string;
  catalog: WorkOrderCatalog;
  /** From the item search, when the row came from it. */
  presetSymbol?: string;
  presetQty?: number;
  presetSourceRegionUid?: string;
  onClose: () => void;
  onPlaced: () => void;
}

/**
 * Place a work order on any row: the plot is read live first, since its
 * queue decides `max_end_date` and someone may have taken a spot since the
 * table was loaded.
 */
export default function PlaceWorkOrderLive({
  row,
  player,
  catalog,
  presetSymbol,
  presetQty,
  presetSourceRegionUid,
  onClose,
  onPlaced,
}: Props) {
  const live = useAsyncData(
    `live-building-plot|${row.plotId}`,
    async () => ({
      settings: await getLiveBuildingPlot(row.plotId),
      readAt: Date.now(),
    }),
    { errorMessage: "Could not read the building's queue" }
  );

  if (!live.data?.settings) {
    return (
      <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
        <DialogContent>
          {live.error ? (
            <Alert severity="error">{live.error}</Alert>
          ) : live.loading || !live.data ? (
            <CircularProgress size={24} />
          ) : (
            <Alert severity="warning">
              There is no finished building on this plot anymore.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
    );
  }

  const current = withSettings(row, live.data.settings, {
    player,
    nowMs: live.data.readAt,
    timeCrystalPp: row.timeCrystalPp,
  });
  return (
    <PlaceWorkOrderDialog
      target={targetFromRow(current)}
      player={player}
      catalog={catalog}
      presetSymbol={presetSymbol}
      presetQty={presetQty}
      presetSourceRegionUid={presetSourceRegionUid}
      onClose={onClose}
      onPlaced={onPlaced}
    />
  );
}
