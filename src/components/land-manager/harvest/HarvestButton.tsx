"use client";

import { usePayDonations } from "@/hooks/usePayDonations";
import {
  recordDonationsLog,
  recordHarvestLog,
} from "@/lib/backend/actions/land-manager/log-actions";
import { getLandPools } from "@/lib/frontend/land-data";
import { planDesiredDonations } from "@/lib/frontend/donationPayment";
import { broadcastHarvest } from "@/lib/frontend/executeHarvestFlow";
import {
  resolveOreHarvest,
  summarizeHarvestedResources,
} from "@/lib/frontend/harvestOps";
import {
  DEFAULT_DONATION_RECIPIENT,
  DonationConfig,
} from "@/types/landManager";
import { SplHarvestableResource } from "@/types/spl/landManager";
import { Agriculture as HarvestIcon } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  Tooltip,
  Typography,
} from "@mui/material";
import { useState } from "react";

interface Props {
  username: string;
  regionUid: string;
  regionNumber: number;
  regionName: string;
  harvestable: SplHarvestableResource[];
  canAfford: boolean;
  donation: DonationConfig;
  mixedOre: boolean;
  onSuccess: () => void;
}

type Status = "idle" | "broadcasting" | "done" | "error";

interface RunResult {
  txIds: string[];
  missingOreSplit: boolean;
}

export default function HarvestButton({
  username,
  regionUid,
  regionNumber,
  regionName,
  harvestable,
  canAfford,
  donation,
  mixedOre,
  onSuccess,
}: Props) {
  const applyDonation =
    donation.enabled &&
    donation.pct > 0 &&
    username.toLowerCase() !== DEFAULT_DONATION_RECIPIENT.toLowerCase();
  const [status, setStatus] = useState<Status>("idle");
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const payDonations = usePayDonations(username);

  const hasAnything = harvestable.length > 0;

  const handleHarvest = async () => {
    setStatus("broadcasting");
    setRunResult(null);
    setErrorMessage(null);

    const region = {
      region_uid: regionUid,
      region_number: regionNumber,
      name: regionName,
    };
    try {
      const { pools } = await getLandPools();

      // ── Phase 1: harvest ──
      const harvestRes = await broadcastHarvest(username, [region]);
      if (!harvestRes.success) {
        setStatus("error");
        setErrorMessage(harvestRes.error ?? "Harvest failed");
        return;
      }
      const resolved = resolveOreHarvest(
        harvestable,
        mixedOre,
        harvestRes.results?.[0]
      );
      const confirmedHarvestable = { [regionUid]: resolved.resources };
      await recordHarvestLog({
        player: username,
        resources: summarizeHarvestedResources(confirmedHarvestable),
        txIds: harvestRes.opTxIds,
      }).catch(() => {});

      // ── Phase 2: donations ──
      const desired = planDesiredDonations(
        [region],
        confirmedHarvestable,
        () => applyDonation,
        donation.pct
      );
      let donationTxIds: string[] = [];
      let donationError: string | null = null;
      if (desired.length > 0) {
        const donationResult = await payDonations.execute(
          desired,
          pools,
          donation
        );
        donationTxIds = donationResult.txIds;
        donationError = donationResult.donationError;
        await recordDonationsLog({
          player: username,
          paidDonations: donationResult.paidDonations,
          unpaidDonations: donationResult.unpaidDonations,
          donationError: donationResult.donationError,
          txIds: donationResult.opTxIds,
        }).catch(() => {});
      }

      setRunResult({
        txIds: [...harvestRes.txIds, ...donationTxIds],
        missingOreSplit: resolved.missingOreSplit,
      });
      if (donationError) {
        setStatus("error");
        setErrorMessage(donationError);
      } else {
        setStatus("done");
      }
      onSuccess();
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Unknown error");
    }
  };

  const donationLabel =
    applyDonation && hasAnything ? ` + ${donation.pct}% donation` : "";

  return (
    <Box>
      <Tooltip
        title={
          !hasAnything
            ? "Nothing to harvest"
            : !canAfford
              ? "Insufficient resources to cover harvest cost"
              : `Harvest all resources${donationLabel}`
        }
      >
        <span>
          <Button
            variant="contained"
            size="small"
            color={!canAfford && hasAnything ? "warning" : "primary"}
            disabled={
              !hasAnything ||
              !canAfford ||
              status === "broadcasting" ||
              payDonations.busy
            }
            onClick={handleHarvest}
            startIcon={
              status === "broadcasting" || payDonations.busy ? (
                <CircularProgress size={14} color="inherit" />
              ) : (
                <HarvestIcon fontSize="small" />
              )
            }
          >
            {status === "broadcasting" || payDonations.busy
              ? "Sending…"
              : "Harvest"}
          </Button>
        </span>
      </Tooltip>

      <Collapse in={status === "done" || status === "error"}>
        <Alert
          severity={status === "done" ? "success" : "error"}
          sx={{ mt: 0.5, py: 0.25, fontSize: "0.72rem" }}
          onClose={() => setStatus("idle")}
        >
          {status === "done" ? (
            <Typography variant="caption">
              Harvested{donationLabel} · TX:{" "}
              {runResult?.txIds?.at(-1) ?? "confirmed"}
              {runResult?.missingOreSplit &&
                " — Ore donations skipped: no confirmed ore breakdown."}
            </Typography>
          ) : (
            <Typography variant="caption">
              {errorMessage ?? "Unknown error"}
            </Typography>
          )}
        </Alert>
      </Collapse>
    </Box>
  );
}
