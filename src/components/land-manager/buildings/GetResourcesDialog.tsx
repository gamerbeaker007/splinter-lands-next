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
import {
  ALL_MAKE_HARVESTABLE_STRATEGIES,
  MAKE_HARVESTABLE_STRATEGY_LABELS,
  type MakeHarvestableStrategy,
} from "@/types/landManager";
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
import { useRef, useState } from "react";
import StrategyChainEditor, {
  chainFromStrategies,
  chainStrategies,
  type StrategyChain,
} from "./StrategyChainEditor";
import TxStatus from "./TxStatus";
import { useTxBroadcast } from "./useTxBroadcast";

const STRATEGY_SHORT_LABELS: Record<MakeHarvestableStrategy, string> = {
  pool: "Pool",
  transfer: "Transfer",
  swap: "Swap",
  buy_dec: "Buy with DEC",
};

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
  strategies: savedStrategies,
  onClose,
  onDone,
}: Props) {
  // The saved Land Manager strategies are the starting point; the chain can
  // be overridden for this dialog only (not saved) and is planned again on
  // "Re-evaluate".
  const [chain, setChain] = useState<StrategyChain<MakeHarvestableStrategy>>(
    () => chainFromStrategies(ALL_MAKE_HARVESTABLE_STRATEGIES, savedStrategies)
  );
  const [strategies, setStrategies] =
    useState<MakeHarvestableStrategy[]>(savedStrategies);
  const draftStrategies = chainStrategies(chain);
  const chainChanged = draftStrategies.join(",") !== strategies.join(",");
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
        <Stack spacing={1} sx={{ mb: 2 }}>
          <Typography variant="subtitle2">Strategy</Typography>
          <StrategyChainEditor
            chain={chain}
            shortLabels={STRATEGY_SHORT_LABELS}
            labels={MAKE_HARVESTABLE_STRATEGY_LABELS}
            disabled={tx.busy || tx.confirmed}
            onChange={setChain}
          />
          <Stack direction="row" alignItems="center" gap={1}>
            <Button
              size="small"
              variant={chainChanged ? "contained" : "outlined"}
              disabled={
                tx.busy ||
                tx.confirmed ||
                plan.loading ||
                draftStrategies.length === 0
              }
              onClick={() => {
                if (chainChanged) setStrategies(draftStrategies);
                else plan.refetch();
              }}
            >
              {chainChanged ? "Re-evaluate with this order" : "Re-evaluate"}
            </Button>
            <Button
              size="small"
              disabled={tx.busy || tx.confirmed || plan.loading}
              onClick={() => {
                setChain(
                  chainFromStrategies(
                    ALL_MAKE_HARVESTABLE_STRATEGIES,
                    savedStrategies
                  )
                );
                setStrategies(savedStrategies);
              }}
            >
              Reset to saved
            </Button>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Starts from your Land Manager settings. Click a strategy to switch
            it on or off, drag it to change the order (the first one is tried
            first), then re-evaluate. Changes here apply to this plan only.
          </Typography>
        </Stack>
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
                The plan below covers the missing resources (
                {strategies.map((s) => STRATEGY_SHORT_LABELS[s]).join(" → ")}
                ). Then place the work order.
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
