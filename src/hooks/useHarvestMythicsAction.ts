import { getTodayPaidDonations } from "@/lib/backend/actions/land-manager/donation-actions";
import { recordMythicHarvestLog } from "@/lib/backend/actions/land-manager/log-actions";
import {
  getBulkRegionData,
  getLandPools,
  getPlayerMythicDeeds,
  invalidatePlayerRegionCaches,
} from "@/lib/frontend/land-data";
import {
  applyDailyCaps,
  buildDonationOps,
  capDonationsAtBalance,
  planMythicDonations,
} from "@/lib/frontend/donationPayment";
import { formatError } from "@/lib/frontend/errorFormat";
import {
  balancesAfterHarvest,
  type HarvestAmount,
} from "@/lib/frontend/harvestOps";
import { harvestPreviewRows } from "@/lib/frontend/preview/actionPreviewRows";
import { broadcastKeepsThenCastles } from "@/lib/frontend/broadcastMythicHarvest";
import { BroadcastResult } from "@/lib/frontend/splBroadcast";
import {
  fragmentsIn,
  HarvestReward,
  harvestRewardsFrom,
} from "@/lib/shared/harvestRewards";
import {
  ActionPlan,
  DEFAULT_DONATION_RECIPIENT,
  DonationConfig,
  MythicHarvestResult,
} from "@/types/landManager";
import { SplProductionOverviewRegion } from "@/types/spl/landManager";
import { useCallback, useState } from "react";
import { PayDonationsResult, usePayDonations } from "./usePayDonations";

interface Params {
  username: string;
  visibleRegions: SplProductionOverviewRegion[];
  donation: DonationConfig;
  onSuccess?: () => void;
}

interface UseHarvestMythicsAction {
  busy: boolean;
  isVerifying: boolean;
  result: BroadcastResult | null;
  /** Special drops (totem fragments) of the last confirmed run. */
  rewards: HarvestReward[];
  clearRewards: () => void;
  error: string | null;
  clearResult: () => void;
  clearError: () => void;
  execute: (planOnly: boolean) => Promise<ActionPlan | null>;
}

type InternalBusy = "running" | "verifying" | null;

export function useHarvestMythicsAction({
  username,
  visibleRegions,
  donation,
  onSuccess,
}: Params): UseHarvestMythicsAction {
  const [internalBusy, setInternalBusy] = useState<InternalBusy>(null);
  const [result, setResult] = useState<BroadcastResult | null>(null);
  const [rewards, setRewards] = useState<HarvestReward[]>([]);
  const [error, setError] = useState<string | null>(null);
  const payDonations = usePayDonations(username);

  const donationEnabled =
    donation.enabled &&
    donation.pct > 0 &&
    username.toLowerCase() !== DEFAULT_DONATION_RECIPIENT.toLowerCase();

  const doExecute = useCallback(
    async (planOnly: boolean): Promise<ActionPlan | null> => {
      setInternalBusy("running");
      setResult(null);
      setRewards([]);
      setError(null);
      try {
        const enabledUids = new Set(visibleRegions.map((r) => r.region_uid));
        const allDeeds = await getPlayerMythicDeeds(true);
        const mythicDeeds = allDeeds.filter((d) =>
          enabledUids.has(d.region_uid)
        );
        const regionNameMap = new Map(
          visibleRegions.map((r) => [r.region_uid, r.name])
        );

        if (planOnly) {
          const [{ pools }, { balances }] = await Promise.all([
            getLandPools(),
            getBulkRegionData(
              visibleRegions.map((r) => r.region_uid),
              !planOnly
            ),
          ]);
          const log = mythicDeeds.map((d) => {
            const taxes =
              d.taxes.map((t) => `${t.token} ${t.balance}`).join(", ") ||
              "nothing";
            const loc =
              d.kingdom_type === "keep"
                ? `region(${d.region_number}) tract(${d.tract_number})`
                : `region(${d.region_number})`;
            return `${d.kingdom_type} ${loc}: ${taxes}`;
          });
          const desired = planMythicDonations(
            mythicDeeds,
            regionNameMap,
            () => donationEnabled,
            donation.pct
          );
          const alreadyPaid = await getTodayPaidDonations(username).catch(
            () => ({})
          );
          const dailyCapped = applyDailyCaps(
            desired,
            alreadyPaid,
            donation.daily_caps
          );
          // The taxes land in their region before donations are paid, so
          // the preview caps against the balance plus the collected taxes.
          const collectedByRegion: Record<string, HarvestAmount[]> = {};
          for (const deed of mythicDeeds)
            for (const tax of deed.taxes)
              (collectedByRegion[deed.region_uid] ??= []).push({
                token_symbol: tax.token,
                amount_claimable: tax.balance,
              });
          const capped = capDonationsAtBalance(
            dailyCapped,
            balancesAfterHarvest(balances, collectedByRegion)
          );
          const { log: donationLog } = buildDonationOps(
            username,
            pools,
            capped
          );
          log.push(...donationLog);
          const collected: Record<string, number> = {};
          for (const deed of mythicDeeds)
            for (const tax of deed.taxes)
              collected[tax.token] = (collected[tax.token] ?? 0) + tax.balance;
          const donated: Record<string, number> = {};
          for (const d of capped)
            donated[d.symbol] = (donated[d.symbol] ?? 0) + d.amount;
          return {
            title: "Review plan — Harvest Mythics",
            log,
            rows: harvestPreviewRows(collected, donated, "Taxes"),
          };
        }

        if (!mythicDeeds.some((d) => d.taxes.length > 0)) {
          setError("No mythic deeds have resources to harvest.");
          return null;
        }

        // ── Phase 1: harvest — every keep confirmed before any castle ──
        const res = await broadcastKeepsThenCastles(
          username,
          mythicDeeds,
          setInternalBusy
        );
        if (!res.success) {
          setError(res.error ?? "Broadcast failed");
          return null;
        }
        const { confirmed } = res;
        // The confirmed tax_collection payloads decide which deeds dropped a
        // fragment — the plan can only estimate the chance.
        const fragments = fragmentsIn(confirmed);

        const harvestResults: MythicHarvestResult[] = mythicDeeds.map((d) => ({
          deed_uid: d.deed_uid,
          region_uid: d.region_uid,
          region_number: d.region_number,
          tract_number: d.tract_number,
          kingdom_type: d.kingdom_type,
          tokens: d.taxes.map((t) => ({
            token: t.token,
            received: t.balance,
          })),
          fragment_found: fragments.has(d.deed_uid),
          fragment_chance: d.estimated_totem_chance ?? 0,
        }));

        // ── Phase 2: donations ──
        setInternalBusy("running");
        const { pools } = await getLandPools();
        const desired = planMythicDonations(
          mythicDeeds,
          regionNameMap,
          () => donationEnabled,
          donation.pct
        );
        let donationOutcome: PayDonationsResult;
        if (desired.length === 0) {
          donationOutcome = {
            success: true,
            paidDonations: {},
            unpaidDonations: {},
            donationError: null,
            txIds: [],
            opTxIds: [],
            log: ["No transferrable donations to pay."],
          };
        } else {
          donationOutcome = await payDonations.execute(
            desired,
            pools,
            donation
          );
          if (donationOutcome.donationError)
            setError(donationOutcome.donationError);
        }

        await recordMythicHarvestLog(username, harvestResults, res.opTxIds, {
          paidDonations: donationOutcome.paidDonations,
          unpaidDonations: donationOutcome.unpaidDonations,
          donationError: donationOutcome.donationError,
          donationTxIds: donationOutcome.opTxIds,
        }).catch(() => {});
        // Revealed once the whole flow (donations included) has finished.
        setRewards(harvestRewardsFrom(confirmed));
        setResult({ success: true, txIds: res.txIds, opTxIds: res.opTxIds });
        // Clear the cached pre-action snapshot so the refresh below reads
        // post-action balances rather than winning a cache hit on stale data.
        await invalidatePlayerRegionCaches().catch(() => {});
        onSuccess?.();
      } catch (err) {
        setError(formatError(err));
      } finally {
        setInternalBusy(null);
      }
      return null;
    },
    [
      username,
      visibleRegions,
      onSuccess,
      payDonations,
      donation,
      donationEnabled,
    ]
  );

  const execute = useCallback(
    async (planOnly: boolean): Promise<ActionPlan | null> =>
      doExecute(planOnly),
    [doExecute]
  );

  return {
    busy: internalBusy !== null,
    isVerifying: internalBusy === "verifying",
    result,
    rewards,
    clearRewards: () => setRewards([]),
    error,
    clearResult: () => setResult(null),
    clearError: () => setError(null),
    execute,
  };
}
