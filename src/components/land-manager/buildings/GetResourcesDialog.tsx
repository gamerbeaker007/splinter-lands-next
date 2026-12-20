"use client";

import PlanLogBox from "@/components/land-manager/shared/PlanLogBox";
import { useAsyncData } from "@/hooks/useAsyncData";
import { recordMakeHarvestableLog } from "@/lib/backend/actions/land-manager/log-actions";
import { formatInt } from "@/lib/formatters";
import {
  buildGetResourcesOps,
  type GetResourcesResult,
  regionWithoutProduction,
  type ResourceNeed,
} from "@/lib/frontend/getResourcesOps";
import { getOwnedResources } from "@/lib/frontend/land-buildings-data";
import {
  getBulkRegionData,
  getDecBalance,
  getLandPools,
  getPlayerPoolPositions,
  getProductionOverview,
  invalidatePlayerRegionCaches,
} from "@/lib/frontend/land-data";
import { computePoolHolding } from "@/lib/shared/poolPositionUtils";
import { REGIONAL_RESOURCES } from "@/lib/shared/statics";
import type { MakeHarvestableStrategy } from "@/types/landManager";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import { useRef } from "react";
import TxStatus from "./TxStatus";
import { useTxBroadcast } from "./useTxBroadcast";

interface Props {
  username: string;
  regionUid: string;
  needs: ResourceNeed[];
  strategies: MakeHarvestableStrategy[];
  onClose: () => void;
  onDone: () => void;
}

/**
 * Plan-then-confirm dialog of the "Get resources" flow for a work order:
 * brings the missing regional resources into the order's region with the
 * player's configured strategies. Nothing is sent until the user confirms.
 */
export default function GetResourcesDialog({
  username,
  regionUid,
  needs,
  strategies,
  onClose,
  onDone,
}: Props) {
  const needKey = needs.map((n) => `${n.symbol}:${n.amount}`).join("|");
  const plan = useAsyncData(
    `get-resources|${regionUid}|${needKey}|${strategies.join(",")}`,
    async () => {
      // Only the region list is used (balances come live from
      // getBulkRegionData below), so the shared memo is enough.
      const overview = await getProductionOverview();
      if (overview.error) throw new Error(overview.error);
      // The production regions are the donors; a target region the player
      // only holds resources in (no plots) is added as a receiver, its
      // balance read from the owned-resources call.
      const uids = overview.regions.map((r) => r.region_uid);
      const isProductionRegion = uids.includes(regionUid);
      const usesPool = strategies.includes("pool");
      const [{ harvestable, balances }, owned, dec, { pools }, positions] =
        await Promise.all([
          getBulkRegionData(uids, true),
          isProductionRegion
            ? null
            : getOwnedResources([...new Set(needs.map((n) => n.symbol))], true),
          getDecBalance(username),
          getLandPools(),
          usesPool
            ? getPlayerPoolPositions(
                username,
                [
                  ...new Set([
                    ...REGIONAL_RESOURCES,
                    ...needs.map((n) => n.symbol),
                  ]),
                ],
                true
              )
            : Promise.resolve({}),
        ]);
      const regions = owned
        ? [
            ...overview.regions,
            regionWithoutProduction({
              player: username,
              uid: regionUid,
              name:
                owned.regions.find((r) => r.uid === regionUid)?.name ??
                regionUid,
              number:
                owned.regions.find((r) => r.uid === regionUid)?.number ?? 0,
            }),
          ]
        : overview.regions;
      const storedBalances = owned
        ? { ...balances, [regionUid]: owned.balances[regionUid] ?? {} }
        : balances;
      const poolHoldings = Object.fromEntries(
        Object.entries(positions).map(([symbol, position]) => [
          symbol,
          computePoolHolding(
            position as Parameters<typeof computePoolHolding>[0],
            pools
          ),
        ])
      );
      return buildGetResourcesOps({
        username,
        regionUid,
        needs,
        regions,
        harvestableMap: harvestable,
        storedBalances,
        strategies,
        decBalance: dec,
        pools,
        poolHoldings,
      });
    },
    { errorMessage: "Could not build a plan" }
  );
  const result = plan.data;
  const planRef = useRef<GetResourcesResult | null>(null);

  const tx = useTxBroadcast(username, (opTxIds) => {
    const current = planRef.current;
    if (current) {
      void recordMakeHarvestableLog(username, current.actions, opTxIds).catch(
        (err) => console.error("Failed to record get-resources log", err)
      );
    }
    void invalidatePlayerRegionCaches().catch(() => {});
    onDone();
  });

  return (
    <Dialog
      open
      onClose={tx.busy ? undefined : onClose}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>Get resources — {regionUid}</DialogTitle>
      <DialogContent dividers>
        {plan.loading && (
          <Stack direction="row" alignItems="center" gap={1.5} sx={{ py: 2 }}>
            <CircularProgress size={20} />
            <Typography variant="body2" color="text.secondary">
              Computing proposal from your other regions…
            </Typography>
          </Stack>
        )}
        {plan.error && <Alert severity="error">{plan.error}</Alert>}
        {result && (
          <>
            <Typography variant="body2" gutterBottom>
              Missing in {regionUid}:{" "}
              {result.missing
                .map((m) => `${formatInt(m.amount)} ${m.symbol}`)
                .join(", ") || "nothing"}
              .
            </Typography>
            {result.resolved ? (
              <Alert severity="success" sx={{ mb: 1.5 }}>
                The plan below covers the missing resources (pool → transfer →
                swap → buy with DEC, as configured). Then place the work order.
              </Alert>
            ) : (
              <Alert severity="warning" sx={{ mb: 1.5 }}>
                Could not fully cover it, still short:{" "}
                {result.shortfall
                  .map((s) => `${formatInt(s.amount)} ${s.symbol}`)
                  .join(", ")}
                . Free up surplus in another region, add DEC, or top up
                manually.
              </Alert>
            )}
            <Typography variant="subtitle2" gutterBottom>
              Proposed operations
            </Typography>
            <PlanLogBox
              lines={result.log}
              emptyText="(no resource moves needed)"
              maxHeight={320}
            />
          </>
        )}
      </DialogContent>
      <DialogActions>
        <TxStatus tx={tx} successText="Resources delivered." />
        <Button onClick={onClose} disabled={tx.busy}>
          {tx.confirmed ? "Close" : "Cancel"}
        </Button>
        {!tx.confirmed && (
          <Button
            variant="contained"
            color="warning"
            disabled={
              tx.busy || !result || !result.resolved || result.ops.length === 0
            }
            onClick={() => {
              if (!result) return;
              planRef.current = result;
              void tx.run(result.ops);
            }}
          >
            {tx.busy ? "Working…" : "Get resources"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
