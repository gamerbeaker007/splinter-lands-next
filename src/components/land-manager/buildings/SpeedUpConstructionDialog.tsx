"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { getTimeCrystalBalance } from "@/lib/frontend/land-data";
import { formatHours, formatInt, formatNumber } from "@/lib/formatters";
import { estimateConstructionSpeedUp } from "@/lib/shared/buildings/construction-estimate";
import { maxUsefulTimeCrystals } from "@/lib/shared/buildings/work-order-estimate";
import { buildSpeedUpConstructionOp } from "@/lib/shared/operations/opBuilders";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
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

/** Applies Time Crystals to the active building project via `update_worksite`. */
export default function SpeedUpConstructionDialog({
  row,
  player,
  onClose,
  onDone,
}: Props) {
  const [now] = useState(() => Date.now());
  const [crystals, setCrystals] = useState(1);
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
  const deed = row.deed;
  const projectId = deed?.stakingDetail?.active_land_project_id ?? null;
  const remainingPp = row.construction
    ? Math.max(0, row.construction.pp_required - row.construction.pp_spent)
    : null;
  const maxUsefulCrystals =
    remainingPp === null
      ? 0
      : maxUsefulTimeCrystals(remainingPp, row.timeCrystalPp);
  const maxSpend = Math.min(maxUsefulCrystals, Math.floor(balance.data ?? 0));
  const used = Math.min(
    maxSpend,
    Number.isSafeInteger(crystals) ? crystals : 0
  );
  const endsAt = row.constructionEndsAtMs;
  const estimate = estimateConstructionSpeedUp({
    remainingPp,
    ppPerHour: row.construction?.pp_staked ?? 0,
    projectedEndMs: endsAt,
    nowMs: now,
    timeCrystals: used,
    timeCrystalPp: row.timeCrystalPp,
  });

  const speedUp = async () => {
    if (!deed || projectId === null || used <= 0 || balance.data === undefined)
      return;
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
        buildSpeedUpConstructionOp(
          player,
          deed.region_uid,
          deed.deed_uid,
          projectId,
          used
        ),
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
        Speed up construction — {row.name} (plot {row.plotId})
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          {projectId === null && (
            <Alert severity="error">
              SPL did not provide an active construction project ID.
            </Alert>
          )}
          <Stack direction="row" spacing={1} alignItems="flex-start">
            <TextField
              size="small"
              type="number"
              label={`Time Crystals (max ${maxSpend})`}
              value={used}
              disabled={
                tx.busy ||
                checkingBalance ||
                balance.loading ||
                balance.data === undefined ||
                balance.error !== null
              }
              onChange={(event) => {
                const next = Number(event.target.value);
                setCrystals(
                  Math.min(
                    maxSpend,
                    Math.max(0, Number.isFinite(next) ? Math.floor(next) : 0)
                  )
                );
              }}
              slotProps={{ htmlInput: { min: 0, max: maxSpend, step: 1 } }}
              fullWidth
            />
            <Button
              onClick={() => setCrystals(maxSpend)}
              disabled={
                tx.busy ||
                checkingBalance ||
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
          {remainingPp !== null && (
            <Typography variant="body2" color="text.secondary">
              {formatInt(remainingPp)} PP left
              {estimate.hoursLeft !== null &&
                ` (${formatHours(estimate.hoursLeft)})`}
              .{" "}
              {used > 0 &&
                estimate.hoursAfterCrystals !== null &&
                `With ${used} crystal${used === 1 ? "" : "s"} it completes in about ${formatHours(estimate.hoursAfterCrystals)}.`}
            </Typography>
          )}
          <Typography variant="caption" color="text.secondary">
            SPL applies the crystals to this construction project. The
            completion estimate refreshes after confirmation.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <TxStatus tx={tx} successText="Construction sped up." />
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
              !deed ||
              projectId === null ||
              used < 1 ||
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
