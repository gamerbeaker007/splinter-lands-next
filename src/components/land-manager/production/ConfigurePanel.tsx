"use client";

import { renderResourceIcon } from "@/components/ui/resource/Resource";
import { Resource } from "@/constants/resource/resource";
import { useAsyncData } from "@/hooks/useAsyncData";
import { UseProductionPlotActions } from "@/hooks/useProductionPlotActions";
import { useDerivedState } from "@/hooks/useSyncedState";
import { formatFixed, formatInt, formatNumber } from "@/lib/formatters";
import {
  getLiveBuildingPlot,
  isFinishedBuilding,
} from "@/lib/frontend/land-buildings-data";
import { getDecBalance, getRegionDEC } from "@/lib/frontend/land-data";
import { getPlotConfigureData } from "@/lib/frontend/land-production-data";
import type { BroadcastResult } from "@/lib/frontend/splBroadcast";
import { deedToPlotPlannerData } from "@/lib/frontend/utils/deedToPlotPlanner";
import {
  calcStakedDecNeeded,
  determineBloodlineBoost,
  determineProductionBoost,
} from "@/lib/frontend/utils/plannerCalcs";
import {
  borrowedCardRestriction,
  buildingRulesApply,
  buildingStakeIssues,
  effectiveBuildingPp,
  isBuildingUnderConstruction,
  minAllowedWorkOrderPp,
  projectWorkOrderPp,
} from "@/lib/shared/buildings/building-staking-rules";
import { checkBuildingBasePp } from "@/lib/shared/buildings/foreman";
import { isOrderFinished } from "@/lib/shared/buildings/work-order-estimate";
import { CalculationUnavailableError } from "@/lib/shared/costCalc";
import { DeedComplete } from "@/types/deed";
import {
  cardFoilOptions,
  plotRarityModifiers,
  resourceWorksiteMap,
  runiModifiers,
  SlotInput,
  titleModifiers,
  totemModifiers,
} from "@/types/planner";
import { Prices } from "@/types/price";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { useCallback, useMemo, useState } from "react";
import { MdInfo } from "react-icons/md";
import TxStatus from "../buildings/TxStatus";
import AssetPickerDialog, {
  PickerKind,
  PickerResult,
} from "./AssetPickerDialog";
import {
  boostOverrides,
  diffStagedConfig,
  initStagedConfig,
  MAX_WORKER_SLOTS,
  SpotCardVM,
  stagedHasChanges,
} from "./productionConfigTypes";
import {
  EmptySpot,
  FilledCardSpot,
  FilledItemSpot,
  SPOT_WIDTH,
} from "./SpotTile";
import {
  projectBuildingPlot,
  projectPlot,
} from "./worker-actions/workerScoring";
import WorkerSelectDialog from "./worker-actions/WorkerSelectDialog";

/** Format a signed delta like "+1,234" / "-1,234" / "0". */
function fmtDelta(n: number): string {
  const s = formatNumber(Math.abs(n));
  return n > 0 ? `+${s}` : n < 0 ? `-${s}` : "0";
}

function deltaColor(n: number, higherIsBetter = true): string {
  if (n === 0) return "text.secondary";
  const good = higherIsBetter ? n > 0 : n < 0;
  return good ? "success.main" : "error.main";
}

function fmtPct(n: number): string {
  return `${formatFixed(n, 1)}%`;
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function sameUid(
  a: { uid: string } | null | undefined,
  b: { uid: string } | null | undefined
): boolean {
  return (a?.uid ?? null) === (b?.uid ?? null);
}

const IMPACT_ROW_TRANSITION_MS = 1000;

type ResourceRate = { resource: string; amount: number };

/** Render one or more resource consumption rates, optionally with their change. */
function renderConsume(rates: ResourceRate[], deltas: ResourceRate[] = []) {
  const amountByResource = new Map(
    rates.map((rate) => [rate.resource, rate.amount])
  );
  const deltaByResource = new Map(
    deltas.map((delta) => [delta.resource, delta.amount])
  );

  // Include resources that were removed from the staged configuration as zero.
  for (const { resource } of deltas) {
    if (!amountByResource.has(resource)) amountByResource.set(resource, 0);
  }

  const rows = [...amountByResource.entries()].map(([resource, amount]) => ({
    resource,
    amount,
    delta: deltaByResource.get(resource),
  }));

  const renderRate = (row: (typeof rows)[number], hideDelta = true) => (
    <>
      <Stack
        direction={hideDelta ? "column" : "row"}
        spacing={hideDelta ? 0 : 0.5}
        alignItems={hideDelta ? "flex-start" : "center"}
      >
        <Typography
          variant="caption"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 0.5,
          }}
        >
          {renderResourceIcon(row.resource as Resource)}

          {row.amount.toFixed(1)}
        </Typography>
        {row.delta !== undefined && !hideDelta && (
          <Typography variant="caption" color="text.secondary">
            (
            <Box component="span" sx={{ color: deltaColor(row.delta) }}>
              {fmtDelta(row.delta)}
            </Box>
            )
          </Typography>
        )}
      </Stack>
    </>
  );

  return (
    <Tooltip
      arrow
      placement="top"
      title={
        <Box>
          <Typography fontSize={12} fontWeight="bold" mb={0.5}>
            Consumes:
          </Typography>
          {rows.length === 0 ? (
            <Typography fontSize={12}>None</Typography>
          ) : (
            rows.map((row) => (
              <Box
                key={row.resource}
                display="flex"
                alignItems="center"
                gap={0.5}
                mb={0.25}
              >
                {renderRate(row, false)}
              </Box>
            ))
          )}
        </Box>
      }
    >
      <Box display="flex" gap={0.5} minWidth={0}>
        {rows.length === 0 ? (
          <Typography variant="caption" color="text.secondary">
            none
          </Typography>
        ) : rows.length === 1 ? (
          renderRate(rows[0], true)
        ) : (
          <>
            <MdInfo size={15} />
          </>
        )}
      </Box>
    </Tooltip>
  );
}

function toPlannerSlotInput(
  card: {
    set: string;
    rarity: SpotCardVM["rarity"];
    bcx: number;
    foil: number;
    element: SpotCardVM["element"];
    secondaryElement: SpotCardVM["secondaryElement"];
    land_base_pp?: number;
    bloodline?: string;
    landBoosts?: SlotInput["landBoosts"] | null;
  },
  id: number
): SlotInput {
  return {
    id,
    set: card.set as SlotInput["set"],
    rarity: card.rarity,
    bcx: card.bcx,
    landBasePP: card.land_base_pp,
    foil: cardFoilOptions[card.foil] ?? "regular",
    element: card.element,
    secondaryElement: card.secondaryElement,
    bloodline: (card.bloodline ?? "Unknown") as SlotInput["bloodline"],
    landBoosts: card.landBoosts ?? undefined,
  };
}

interface Props {
  deed: DeedComplete;
  username: string;
  spsRatio: number;
  prices: Prices | null;
  actions: UseProductionPlotActions;
  /** Called after a successful Save so the page can reload. */
  onSaved: () => void;
  /** Building plots: no runi, no worksite output, PP/DEC summary only. */
  building?: boolean;
  /** Worker slots to offer (from the building level); shown 5 per row. */
  maxWorkers?: number;
  /** Base PP the building level can use; enables the foreman check. */
  basePpCap?: number;
  /**
   * The building's production now (`work_order_pp`) and the lowest it may
   * drop to for other players' queued orders (0 when there are none).
   */
  workOrderPp?: { current: number; minAllowed: number };
}

export default function ConfigurePanel({
  deed,
  username,
  spsRatio,
  prices,
  actions,
  onSaved,
  building: buildingProp = false,
  maxWorkers: maxWorkersProp,
  basePpCap: basePpCapProp,
  workOrderPp: workOrderPpProp,
}: Props) {
  const building = buildingProp || isFinishedBuilding(deed);
  // Also while a building is constructed or removed again (SPL's rules).
  const buildingRules = building || buildingRulesApply(deed);
  const readBuildingQueue = buildingRules && !isBuildingUnderConstruction(deed);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const {
    data: loaded,
    loading,
    error,
  } = useAsyncData(
    `${deed.deed_uid}|${deed.region_number}|${reloadKey}|${buildingRules}|${readBuildingQueue}`,
    async () => {
      const [plotData, decBalance, liveBuilding] = await Promise.all([
        getPlotConfigureData(deed.deed_uid),
        // A building plot stakes extra DEC from the balance (or SPL refuses).
        buildingRules
          ? getDecBalance(username).catch(() => null)
          : Promise.resolve(null),
        readBuildingQueue
          ? getLiveBuildingPlot(deed.plot_id)
          : Promise.resolve(null),
      ]);
      const hasOtherPlayersOrders =
        liveBuilding?.work_orders.some(
          (order) =>
            order.player.toLowerCase() !== username.toLowerCase() &&
            !isOrderFinished(order, Date.now())
        ) ?? false;
      return {
        plotData,
        decBalance,
        liveBuilding,
        hasOtherPlayersOrders,
        minAllowedWorkOrderPp: liveBuilding
          ? minAllowedWorkOrderPp(
              liveBuilding.work_orders,
              deed.player,
              Date.now()
            )
          : 0,
      };
    },
    { errorMessage: "Failed to load plot" }
  );
  const data = loaded?.plotData ?? null;
  const isRentable = loaded?.liveBuilding?.is_rentable ?? false;
  const hasOtherPlayersOrders = loaded?.hasOtherPlayersOrders ?? false;
  // A caller without the catalog (the Production page) gets the building's
  // slots, base-PP cap and work order PP from the live plot read, so the
  // panel is the same everywhere: foreman check and PP note included.
  const liveBuilding = building ? (loaded?.liveBuilding ?? null) : null;
  const maxWorkers = maxWorkersProp ?? liveBuilding?.worker_slots;
  const basePpCap = basePpCapProp ?? liveBuilding?.building_base_pp_cap;
  const workOrderPp =
    workOrderPpProp ??
    (liveBuilding
      ? {
          current: liveBuilding.work_order_pp,
          minAllowed: loaded?.minAllowedWorkOrderPp ?? 0,
        }
      : undefined);
  // Buildings offer every slot the API allows (up to 50), shown 5 per row.
  const slotCount = building
    ? Math.max(
        MAX_WORKER_SLOTS,
        maxWorkers ?? deed.stakingDetail?.max_workers_allowed ?? 0
      )
    : MAX_WORKER_SLOTS;
  // The region's DEC (for the shortfall warning) loads on its own, so the
  // panel never waits on it: one region overview (~1 s, memoised per region,
  // dropped after a broadcast) instead of the full production overview.
  const {
    data: regionDEC = null,
    loading: regionDECLoading,
    error: regionDECError,
  } = useAsyncData(
    `region-dec|${deed.region_uid}|${reloadKey}`,
    () => getRegionDEC(deed.region_uid),
    { errorMessage: "Failed to load the region's DEC" }
  );
  // The staged edit starts over from every freshly loaded on-chain state.
  const [staged, setStaged] = useDerivedState(data, (d) =>
    d ? initStagedConfig(d, slotCount) : null
  );

  // item/runi picker
  const [picker, setPicker] = useState<PickerKind | null>(null);
  // worker selection modal
  const [workerOpen, setWorkerOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{
    busy: boolean;
    error: string | null;
    result: BroadcastResult | null;
    confirmed: boolean;
  }>({ busy: false, error: null, result: null, confirmed: false });

  // Projected production impact of the staged config vs the current on-chain
  // state (current and staged scored the same way so the delta is meaningful).
  const { projection, projectionError } = useMemo(() => {
    if (!data || !staged || (!building && !prices))
      return { projection: null, projectionError: null };
    const stagedWorkers = staged.workers.filter(Boolean) as SpotCardVM[];
    try {
      const project = (
        workers: Parameters<typeof projectBuildingPlot>[1],
        o: ReturnType<typeof boostOverrides>
      ) =>
        building
          ? projectBuildingPlot(deed, workers, o)
          : projectPlot(deed, workers, prices!, spsRatio, o);
      const current = project(
        data.workers,
        boostOverrides({
          title: data.title,
          totem: data.totem,
          runi: data.runi,
        })
      );
      const next = project(
        stagedWorkers,
        boostOverrides({
          title: staged.title,
          totem: staged.totem,
          runi: staged.runi,
        })
      );
      return { projection: { current, next }, projectionError: null };
    } catch (error) {
      if (!(error instanceof CalculationUnavailableError)) throw error;
      return { projection: null, projectionError: error.message };
    }
  }, [deed, data, staged, prices, spsRatio, building]);

  const handlePick = useCallback(
    (result: PickerResult) => {
      setStaged((prev) => {
        if (!prev || !picker) return prev;
        if (result.kind === "runi") return { ...prev, runi: result.runi };
        // item kinds map 1:1 to a spot
        if (picker === "powerCore") return { ...prev, powerCore: result.item };
        if (picker === "totem") return { ...prev, totem: result.item };
        if (picker === "title") return { ...prev, title: result.item };
        return prev;
      });
      setPicker(null);
    },
    [picker, setPicker, setStaged]
  );

  const handleWorkerConfirm = useCallback(
    (picks: SpotCardVM[]) => {
      setStaged((prev) => {
        if (!prev) return prev;
        const workers = [...prev.workers];
        const empties = workers
          .map((w, i) => (w === null ? i : -1))
          .filter((i) => i >= 0);
        picks.forEach((p, k) => {
          if (k < empties.length) workers[empties[k]] = p;
        });
        return { ...prev, workers };
      });
      setWorkerOpen(false);
    },
    [setStaged, setWorkerOpen]
  );

  const clearWorker = (idx: number) =>
    setStaged((prev) => {
      if (!prev) return prev;
      const workers = [...prev.workers];
      workers[idx] = null;
      return { ...prev, workers };
    });

  const handleSave = async () => {
    if (!data || !staged) return;
    const input = diffStagedConfig(data, staged);
    if (!stagedHasChanges(input)) return;

    if (shortfallWarningMessage) {
      if (!window.confirm(`${shortfallWarningMessage}\n\nSave anyway?`)) {
        return;
      }
    } else if (
      !building &&
      !window.confirm(
        "Save will cause a auto harvest of this plot make sure you have enough resource for the harvest, continue?"
      )
    ) {
      return;
    }

    setSaveStatus({
      busy: true,
      error: null,
      result: null,
      confirmed: false,
    });
    const res = await actions.saveStakeChange(deed.deed_uid, input);
    setSaveStatus({
      busy: false,
      error: res.error ?? null,
      result: res.txIds
        ? { success: res.success, txIds: res.txIds, opTxIds: [] }
        : null,
      confirmed: res.success,
    });
    if (res.success) {
      reload();
      onSaved();
    }
  };

  const originalStaged = useMemo(
    () => (data ? initStagedConfig(data, slotCount) : null),
    [data, slotCount]
  );

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
        <CircularProgress size={24} />
      </Box>
    );
  }
  if (error) {
    return (
      <Alert severity="error" sx={{ my: 1 }}>
        {error}
      </Alert>
    );
  }
  if (!data || !staged || !originalStaged) return null;

  // Worksites cap at MAX_WORKER_SLOTS workers. We intentionally do NOT use
  // `deed.stakingDetail.max_workers_allowed` here: it reports 0 while a plot is
  // unpowered, which would hide the slots. (This will need revisiting once
  // buildings ship, as those allow a different worker count.)
  const workerSlots = staged.workers.slice(0, slotCount);

  const emptyWorkerSlots = workerSlots.filter((w) => w === null).length;
  const excludeUids = [
    ...workerSlots.filter(Boolean).map((w) => (w as SpotCardVM).uid),
    ...(staged.runi ? [staged.runi.uid] : []),
  ];
  const buildingWorkers = workerSlots.filter(
    (w): w is SpotCardVM => w !== null
  );
  // Buildings use base PP only up to the lower of the level's and the
  // foreman's cap, and nothing at all without a foreman.
  const basePpCheck =
    building && basePpCap !== undefined
      ? checkBuildingBasePp(buildingWorkers, basePpCap)
      : null;
  const overCapWorkerUids = new Set(
    basePpCheck
      ? basePpCheck.wastedByCard.flatMap((wasted, index) =>
          wasted > 0 ? [buildingWorkers[index].uid] : []
        )
      : []
  );
  const changeInput = diffStagedConfig(data, staged);
  const hasChanges = stagedHasChanges(changeInput);
  const busy = actions.busy;

  const powerCoreChanged = !sameUid(staged.powerCore, originalStaged.powerCore);
  const runiChanged = !sameUid(staged.runi, originalStaged.runi);
  const totemChanged = !sameUid(staged.totem, originalStaged.totem);
  const titleChanged = !sameUid(staged.title, originalStaged.title);
  const workerChangedByIndex = workerSlots.map(
    (worker, idx) => !sameUid(worker, originalStaged.workers[idx])
  );

  const resetPowerCore = () =>
    setStaged((prev) =>
      prev ? { ...prev, powerCore: originalStaged.powerCore } : prev
    );
  const resetRuni = () =>
    setStaged((prev) => (prev ? { ...prev, runi: originalStaged.runi } : prev));
  const resetWorker = (idx: number) =>
    setStaged((prev) => {
      if (!prev) return prev;
      const workers = [...prev.workers];
      workers[idx] = originalStaged.workers[idx] ?? null;
      return { ...prev, workers };
    });
  const resetTotem = () =>
    setStaged((prev) =>
      prev ? { ...prev, totem: originalStaged.totem } : prev
    );
  const resetTitle = () =>
    setStaged((prev) =>
      prev ? { ...prev, title: originalStaged.title } : prev
    );

  // Projected deltas (staged − current). Consume is per-resource (GRAIN/IRON/…).
  const boostPpDelta = projection
    ? projection.next.boostedPP - projection.current.boostedPP
    : 0;
  const basePpDelta = projection
    ? projection.next.basePP - projection.current.basePP
    : 0;

  const produceResource =
    projection?.next.produce[0]?.resource ??
    projection?.current.produce[0]?.resource ??
    "";
  const produceDelta = projection
    ? (projection.next.produce[0]?.amount ?? 0) -
      (projection.current.produce[0]?.amount ?? 0)
    : 0;
  const netDelta =
    projection?.next.netDEC != null && projection.current.netDEC != null
      ? projection.next.netDEC - projection.current.netDEC
      : null;
  const captureRateDelta = projection
    ? (projection.next.captureRate ?? 0) - (projection.current.captureRate ?? 0)
    : 0;

  // Estimate plot DEC needed using the same planner formula as PriceOutput,
  // then anchor to the live current staking value for stable deltas.
  const currentStaking = deed.stakingDetail;
  const stagedWorkers = staged.workers.filter(Boolean) as SpotCardVM[];
  const currentSlotsForDec = data.workers.map((w, i) =>
    toPlannerSlotInput(w, i + 1)
  );
  const nextSlotsForDec = stagedWorkers.map((w, i) =>
    toPlannerSlotInput(w, i + 1)
  );

  const currentPlotPlannerData = deedToPlotPlannerData(
    deed,
    currentSlotsForDec,
    boostOverrides({ title: data.title, totem: data.totem, runi: data.runi })
  );
  const nextPlotPlannerData = deedToPlotPlannerData(
    deed,
    nextSlotsForDec,
    boostOverrides({
      title: staged.title,
      totem: staged.totem,
      runi: staged.runi,
    })
  );

  const currentDecProjection = calcStakedDecNeeded(
    currentSlotsForDec,
    Boolean(data.runi)
  );
  const nextDecProjection = calcStakedDecNeeded(
    nextSlotsForDec,
    Boolean(staged.runi)
  );
  const currentObservedDecNeeded = toFiniteNumber(
    currentStaking?.total_dec_stake_needed,
    0
  );
  const projectionScale =
    currentDecProjection.decNeeded > 0
      ? toFiniteNumber(
          currentObservedDecNeeded / currentDecProjection.decNeeded
        )
      : 1;

  const currentDecStakeNeeded = currentObservedDecNeeded;
  const nextDecStakeNeeded = toFiniteNumber(
    nextDecProjection.decNeeded * projectionScale,
    currentDecStakeNeeded
  );
  const decStakeNeededDelta = nextDecStakeNeeded - currentDecStakeNeeded;

  const calcPlannerTotalBoost = (
    cardInput: SlotInput[],
    plotRarity: keyof typeof plotRarityModifiers,
    worksiteType: typeof currentPlotPlannerData.worksiteType,
    title: keyof typeof titleModifiers,
    totem: keyof typeof totemModifiers,
    runi: keyof typeof runiModifiers
  ) => {
    const productionBoost = determineProductionBoost(
      resourceWorksiteMap[worksiteType],
      cardInput
    );
    const bloodlineBoost =
      determineBloodlineBoost(cardInput).totalBloodlineBoost;
    return (
      plotRarityModifiers[plotRarity] +
      titleModifiers[title] +
      totemModifiers[totem] +
      runiModifiers[runi] +
      productionBoost +
      bloodlineBoost
    );
  };

  const currentTotalBoost = calcPlannerTotalBoost(
    currentPlotPlannerData.cardInput,
    currentPlotPlannerData.plotRarity,
    currentPlotPlannerData.worksiteType,
    currentPlotPlannerData.title,
    currentPlotPlannerData.totem,
    currentPlotPlannerData.runi
  );
  const nextTotalBoost = calcPlannerTotalBoost(
    nextPlotPlannerData.cardInput,
    nextPlotPlannerData.plotRarity,
    nextPlotPlannerData.worksiteType,
    nextPlotPlannerData.title,
    nextPlotPlannerData.totem,
    nextPlotPlannerData.runi
  );
  const boostDelta = nextTotalBoost - currentTotalBoost;

  const regionImpact =
    regionDEC && projection
      ? (() => {
          const currentRequired = toFiniteNumber(regionDEC.dec_stake_needed, 0);
          const inUse = toFiniteNumber(regionDEC.dec_stake_in_use, 0);
          const projectedRequired = currentRequired + decStakeNeededDelta;
          const currentShortfall = Math.max(0, currentRequired - inUse);
          const projectedShortfall = Math.max(0, projectedRequired - inUse);
          return {
            currentShortfall,
            projectedShortfall,
            shortfallIncrease: Math.max(
              0,
              projectedShortfall - currentShortfall
            ),
          };
        })()
      : null;

  const shortfallWarningMessage =
    hasChanges && regionImpact && regionImpact.projectedShortfall > 0
      ? regionImpact.shortfallIncrease > 0
        ? `Be aware: you will have a DEC shortage in region R${deed.region_number}. This will trigger an auto-harvest on that region. Projected shortfall: ${formatInt(
            regionImpact.projectedShortfall
          )} DEC (increase ${formatInt(regionImpact.shortfallIncrease)} DEC).`
        : `Be aware: you will have a DEC shortage in region R${deed.region_number}. This will trigger an auto-harvest on that region. Projected shortfall: ${formatInt(
            regionImpact.projectedShortfall
          )} DEC.`
      : null;

  // SPL's building staking rules (`building-staking-rules.ts`): what it would
  // refuse is shown and blocks Save.
  const currentBasePpCheck =
    building && basePpCap !== undefined
      ? checkBuildingBasePp(data.workers, basePpCap)
      : null;
  const nextWorkOrderPp =
    workOrderPp && projection && basePpCheck && currentBasePpCheck
      ? projectWorkOrderPp(
          workOrderPp.current,
          effectiveBuildingPp(projection.current.boostedPP, currentBasePpCheck),
          effectiveBuildingPp(projection.next.boostedPP, basePpCheck)
        )
      : null;
  const stakeIssues = buildingRules
    ? buildingStakeIssues({
        player: username,
        cards: workerSlots.filter((w): w is SpotCardVM => w !== null),
        buildingRulesApply: buildingRules,
        isRentable,
        hasOtherPlayersOrders,
        hasRuni: !!staged.runi,
        minAllowedPp: workOrderPp?.minAllowed ?? 0,
        currentPp: workOrderPp?.current ?? null,
        nextPp: nextWorkOrderPp,
        extraDecNeeded: Math.max(0, decStakeNeededDelta),
        decBalance: loaded?.decBalance ?? null,
      })
    : [];

  const showRationLitWarning =
    projection?.next.rationingLite && (projection?.next.basePP ?? 0) > 20_000
      ? `Warning: Your base PP will exceed 20,000 with Rationing Lite.
       As a result, Rationing Lite will not be applied.`
      : null;

  const showBasePPWarning =
    (projection?.next.basePP ?? 0) > 100_000
      ? `Warning: Your base PP will exceed 100,000.
       As a result, it will be capped to 100,000.`
      : null;

  const consumeDeltas: ResourceRate[] = projection
    ? (() => {
        const m = new Map<string, number>();
        for (const c of projection.current.consume)
          m.set(c.resource, (m.get(c.resource) ?? 0) - c.amount);
        for (const c of projection.next.consume)
          m.set(c.resource, (m.get(c.resource) ?? 0) + c.amount);
        return [...m.entries()]
          .filter(([, a]) => Math.round(a) !== 0)
          .map(([resource, amount]) => ({ resource, amount }));
      })()
    : [];

  const borrowedRestriction = (w: SpotCardVM) =>
    borrowedCardRestriction(w, username, {
      buildingRulesApply: buildingRules,
      isRentable,
      hasOtherPlayersOrders,
    });
  const workerLabel = (w: SpotCardVM, i: number) =>
    borrowedRestriction(w)
      ? "Not allowed"
      : basePpCheck?.foreman === w
        ? "Foreman"
        : `Worker ${i + 1}`;
  const workerLabelColor = (w: SpotCardVM) =>
    borrowedRestriction(w)
      ? "error.main"
      : basePpCheck?.foreman === w
        ? "primary.main"
        : undefined;
  const workerLabelTooltip = (w: SpotCardVM) =>
    borrowedRestriction(w)
      ? `Delegated or rented (owner ${w.owner}): ${borrowedRestriction(w)}`
      : basePpCheck?.foreman === w
        ? `Foreman: lets the building use up to ${formatInt(basePpCheck.foremanCap)} base PP.`
        : undefined;

  const renderWorker = (w: (typeof workerSlots)[number], i: number) => (
    <Stack key={`worker-${i}`} spacing={0.35} alignItems="center">
      {w ? (
        <FilledCardSpot
          label={workerLabel(w, i)}
          labelColor={workerLabelColor(w)}
          labelTooltip={workerLabelTooltip(w)}
          card={w}
          overCap={overCapWorkerUids.has(w.uid)}
          disabled={busy}
          onClear={() => clearWorker(i)}
        />
      ) : (
        <EmptySpot
          label={`Worker ${i + 1}`}
          disabled={busy}
          onClick={() => setWorkerOpen(true)}
        />
      )}
      {workerChangedByIndex[i] && (
        <Button
          size="small"
          variant="text"
          color="inherit"
          disabled={busy}
          onClick={() => resetWorker(i)}
          sx={{
            minWidth: 0,
            px: 0.5,
            py: 0,
            fontSize: 11,
            textTransform: "none",
          }}
        >
          Reset
        </Button>
      )}
    </Stack>
  );

  return (
    <Box sx={{ py: 1.5, px: 1 }}>
      <Stack
        direction="row"
        gap={1.5}
        flexWrap="wrap"
        alignItems="flex-start"
        sx={{ mb: 1.5 }}
      >
        {/* Power Core */}
        <Stack spacing={0.35} alignItems="center">
          {staged.powerCore ? (
            <FilledItemSpot
              label="Power Core"
              item={staged.powerCore}
              disabled={busy}
              onClear={() => setStaged({ ...staged, powerCore: null })}
            />
          ) : (
            <EmptySpot
              label="Power Core"
              disabled={busy}
              onClick={() => setPicker("powerCore")}
            />
          )}
          {powerCoreChanged && (
            <Button
              size="small"
              variant="text"
              color="inherit"
              disabled={busy}
              onClick={resetPowerCore}
              sx={{
                minWidth: 0,
                px: 0.5,
                py: 0,
                fontSize: 11,
                textTransform: "none",
              }}
            >
              Reset
            </Button>
          )}
        </Stack>

        {/* Runi (on a building only to remove one: SPL refuses it there) */}
        {(!building || staged.runi) && (
          <Stack spacing={0.35} alignItems="center">
            {staged.runi ? (
              <FilledCardSpot
                label="Runi"
                card={staged.runi}
                disabled={busy}
                onClear={() => setStaged({ ...staged, runi: null })}
              />
            ) : (
              <EmptySpot
                label="Runi"
                disabled={busy}
                onClick={() => setPicker("runi")}
              />
            )}
            {runiChanged && (
              <Button
                size="small"
                variant="text"
                color="inherit"
                disabled={busy}
                onClick={resetRuni}
                sx={{
                  minWidth: 0,
                  px: 0.5,
                  py: 0,
                  fontSize: 11,
                  textTransform: "none",
                }}
              >
                Reset
              </Button>
            )}
          </Stack>
        )}

        {/* Workers */}
        {workerSlots.slice(0, MAX_WORKER_SLOTS).map(renderWorker)}

        {/* Totem */}
        <Stack spacing={0.35} alignItems="center">
          {staged.totem ? (
            <FilledItemSpot
              label="Totem"
              item={staged.totem}
              disabled={busy}
              onClear={() => setStaged({ ...staged, totem: null })}
            />
          ) : (
            <EmptySpot
              label="Totem"
              disabled={busy}
              onClick={() => setPicker("totem")}
            />
          )}
          {totemChanged && (
            <Button
              size="small"
              variant="text"
              color="inherit"
              disabled={busy}
              onClick={resetTotem}
              sx={{
                minWidth: 0,
                px: 0.5,
                py: 0,
                fontSize: 11,
                textTransform: "none",
              }}
            >
              Reset
            </Button>
          )}
        </Stack>

        {/* Title */}
        <Stack spacing={0.35} alignItems="center">
          {staged.title ? (
            <FilledItemSpot
              label="Title"
              item={staged.title}
              disabled={busy}
              onClear={() => setStaged({ ...staged, title: null })}
            />
          ) : (
            <EmptySpot
              label="Title"
              disabled={busy}
              onClick={() => setPicker("title")}
            />
          )}
          {titleChanged && (
            <Button
              size="small"
              variant="text"
              color="inherit"
              disabled={busy}
              onClick={resetTitle}
              sx={{
                minWidth: 0,
                px: 0.5,
                py: 0,
                fontSize: 11,
                textTransform: "none",
              }}
            >
              Reset
            </Button>
          )}
        </Stack>
      </Stack>

      {Array.from(
        {
          length: Math.ceil(
            Math.max(0, workerSlots.length - MAX_WORKER_SLOTS) /
              MAX_WORKER_SLOTS
          ),
        },
        (_, r) => (
          <Stack
            key={`extra-workers-${r}`}
            direction="row"
            gap={1.5}
            flexWrap="wrap"
            sx={{ mb: 1.5 }}
          >
            <Box aria-hidden="true" sx={{ width: SPOT_WIDTH, flexShrink: 0 }} />
            {workerSlots
              .slice(MAX_WORKER_SLOTS * (r + 1), MAX_WORKER_SLOTS * (r + 2))
              .map((w, k) => renderWorker(w, MAX_WORKER_SLOTS * (r + 1) + k))}
          </Stack>
        )
      )}

      {basePpCheck && basePpCheck.basePp > 0 && (
        <Alert
          severity={
            basePpCheck.foremanCap === 0
              ? "error"
              : basePpCheck.wasted > 0
                ? "warning"
                : "info"
          }
          sx={{ mb: 1.5 }}
        >
          {basePpCheck.foremanCap === 0
            ? "No foreman: a building without a card with Land abilities produces 0 PP."
            : `Base PP ${formatInt(basePpCheck.basePp)} / cap ${formatInt(basePpCheck.cap)} ` +
              `(level ${formatInt(basePpCheck.levelCap)}, foreman ${basePpCheck.foreman?.name} ${formatInt(basePpCheck.foremanCap)}).` +
              (basePpCheck.wasted > 0
                ? ` ${formatInt(basePpCheck.wasted)} base PP is above the cap and not used.`
                : "")}
        </Alert>
      )}

      {stakeIssues.length > 0 && (
        <Alert severity="error" sx={{ mt: 0.75 }}>
          SPL would refuse this change:
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {stakeIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </Box>
        </Alert>
      )}

      {hasChanges && regionDECLoading && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 0.75 }}
        >
          Loading the region&apos;s DEC to check for a shortfall…
        </Typography>
      )}

      {hasChanges && regionDECError && (
        <Alert severity="info" sx={{ mt: 0.75 }}>
          Could not check this region&apos;s DEC shortfall: {regionDECError}
        </Alert>
      )}

      {shortfallWarningMessage && (
        <Alert severity="warning" sx={{ mt: 0.75 }}>
          {shortfallWarningMessage}
        </Alert>
      )}

      {showRationLitWarning && (
        <Alert severity="warning" sx={{ mt: 0.75 }}>
          {showRationLitWarning}
        </Alert>
      )}

      {showBasePPWarning && (
        <Alert severity="warning" sx={{ mt: 0.75 }}>
          {showBasePPWarning}
        </Alert>
      )}

      {projectionError && (
        <Alert severity="warning" sx={{ mt: 0.75 }}>
          Production estimate unavailable: {projectionError}
        </Alert>
      )}

      {projection && (
        <Paper
          // variant="outlined"
          sx={{ mt: 0.75, p: 1 }}
        >
          <Typography variant="caption" color="text.secondary">
            Configure summary
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "auto minmax(0, 1fr)",
                md: `auto repeat(${building ? 2 : 7}, minmax(0, 1fr))`,
              },
              columnGap: 1,
              rowGap: 0.5,
              alignItems: "center",
            }}
          >
            {/* Current row */}
            <Typography
              variant="caption"
              color="text.secondary"
              fontWeight={600}
              minWidth="50px"
            >
              Current:
            </Typography>

            <Typography variant="caption" color="text.secondary">
              Base PP: {formatInt(projection.current.basePP)}
            </Typography>

            <Typography variant="caption" color="text.secondary">
              Boosted PP: {formatInt(projection.current.boostedPP)}
            </Typography>

            {!building && (
              <>
                <Typography variant="caption" color="text.secondary">
                  DEC needed: {formatInt(currentDecStakeNeeded)}
                </Typography>

                <Typography variant="caption" color="text.secondary">
                  Total boost: {fmtPct(currentTotalBoost * 100)}
                </Typography>
              </>
            )}
            {!building && (
              <>
                {projection.current.captureRate !== null ? (
                  <Typography variant="caption" color="text.secondary">
                    Capture rate: {fmtPct(projection.current.captureRate * 100)}
                  </Typography>
                ) : (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.5,
                    }}
                  >
                    Rewards/hr:
                    {produceResource === "ORE"
                      ? " ORE "
                      : renderResourceIcon(produceResource as Resource)}
                    {formatFixed(projection.current.produce[0]?.amount ?? 0, 3)}
                  </Typography>
                )}

                {projection.next.captureRate !== null ? (
                  ""
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    Net:{" "}
                    {projection.current.netDEC === null
                      ? "Unavailable (ore mix varies)"
                      : `${formatFixed(projection.current.netDEC, 3)} DEC`}
                  </Typography>
                )}

                {projection.next.captureRate !== null ? (
                  ""
                ) : (
                  <Box display="flex" alignItems="center" gap={0.5}>
                    <Typography variant="caption" color="text.secondary">
                      Consume/hr:
                    </Typography>
                    {renderConsume(projection.current.consume)}
                  </Box>
                )}
              </>
            )}

            {/* New row with transition */}
            <Collapse
              in={hasChanges}
              timeout={IMPACT_ROW_TRANSITION_MS}
              sx={{
                gridColumn: "1 / -1",
              }}
            >
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "auto minmax(0, 1fr)",
                    md: `auto repeat(${building ? 2 : 7}, minmax(0, 1fr))`,
                  },
                  columnGap: 1,
                  alignItems: "top",
                }}
              >
                <Typography
                  variant="caption"
                  color="text.secondary"
                  fontWeight={600}
                  minWidth="50px"
                >
                  New:
                </Typography>

                <Stack direction="column">
                  <Typography variant="caption" color="text.secondary">
                    Base PP: {formatInt(projection.next.basePP)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    (
                    <Box
                      component="span"
                      sx={{ color: deltaColor(basePpDelta) }}
                    >
                      {fmtDelta(basePpDelta)}
                    </Box>
                    )
                  </Typography>
                </Stack>

                <Stack direction="column">
                  <Typography variant="caption" color="text.secondary">
                    Boosted PP: {formatInt(projection.next.boostedPP)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    (
                    <Box
                      component="span"
                      sx={{ color: deltaColor(boostPpDelta) }}
                    >
                      {fmtDelta(boostPpDelta)}
                    </Box>
                    )
                  </Typography>
                </Stack>

                {!building && (
                  <>
                    <Stack direction="column">
                      <Typography variant="caption" color="text.secondary">
                        DEC needed: {formatInt(nextDecStakeNeeded)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        (
                        <Box
                          component="span"
                          sx={{ color: deltaColor(decStakeNeededDelta, false) }}
                        >
                          {fmtDelta(Math.round(decStakeNeededDelta))}
                        </Box>
                        )
                      </Typography>
                    </Stack>

                    <Stack direction="column">
                      <Typography variant="caption" color="text.secondary">
                        Total boost: {fmtPct(nextTotalBoost * 100)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        (
                        <Box
                          component="span"
                          sx={{ color: deltaColor(boostDelta) }}
                        >
                          {fmtDelta(Math.round(boostDelta * 100))}%
                        </Box>
                        )
                      </Typography>
                    </Stack>
                  </>
                )}

                {!building && (
                  <>
                    {projection.next.captureRate !== null ? (
                      <Stack direction="column">
                        <Typography variant="caption" color="text.secondary">
                          Capture rate:{" "}
                          {fmtPct(projection.next.captureRate * 100)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          (
                          <Box
                            component="span"
                            sx={{ color: deltaColor(captureRateDelta) }}
                          >
                            {fmtDelta(captureRateDelta * 100)}%
                          </Box>
                          )
                        </Typography>
                      </Stack>
                    ) : (
                      <Stack direction="column">
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 0.5,
                          }}
                        >
                          Rewards/hr:{" "}
                          {produceResource === "ORE"
                            ? "ORE "
                            : renderResourceIcon(produceResource as Resource)}
                          {formatFixed(
                            projection.next.produce[0]?.amount ?? 0,
                            3
                          )}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          (
                          <Box
                            component="span"
                            sx={{ color: deltaColor(produceDelta) }}
                          >
                            {fmtDelta(produceDelta)}
                          </Box>
                          )
                        </Typography>
                      </Stack>
                    )}

                    {projection.next.captureRate !== null ? (
                      ""
                    ) : (
                      <Stack direction="column">
                        <Typography variant="caption" color="text.secondary">
                          Net:{" "}
                          {projection.next.netDEC === null
                            ? "Unavailable (ore mix varies)"
                            : `${formatFixed(projection.next.netDEC, 3)} DEC`}
                        </Typography>
                        {netDelta !== null && (
                          <Typography variant="caption" color="text.secondary">
                            (
                            <Box
                              component="span"
                              sx={{ color: deltaColor(netDelta) }}
                            >
                              {fmtDelta(netDelta)}
                            </Box>
                            )
                          </Typography>
                        )}
                      </Stack>
                    )}

                    {projection.next.captureRate !== null ? (
                      ""
                    ) : (
                      <Stack direction="column">
                        <Stack direction="row" spacing={0.5}>
                          <Typography variant="caption" color="text.secondary">
                            Consume/hr:{" "}
                          </Typography>
                          {renderConsume(
                            projection.next.consume,
                            consumeDeltas
                          )}
                        </Stack>

                        {projection.next.consume.length === 1 && (
                          <Typography variant="caption" color="text.secondary">
                            (
                            <Box
                              component="span"
                              sx={{
                                color: deltaColor(
                                  consumeDeltas[0]?.amount ?? 0
                                ),
                              }}
                            >
                              {fmtDelta(consumeDeltas[0]?.amount ?? 0)}
                            </Box>
                            )
                          </Typography>
                        )}
                      </Stack>
                    )}
                  </>
                )}
              </Box>
            </Collapse>
          </Box>{" "}
        </Paper>
      )}

      <Stack
        direction={{ xs: "column", sm: "row" }}
        gap={1}
        alignItems={{ xs: "stretch", sm: "center" }}
        sx={{ mt: 1 }}
      >
        <Button
          variant="contained"
          size="small"
          onClick={handleSave}
          disabled={
            !hasChanges || busy || regionDECLoading || stakeIssues.length > 0
          }
        >
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button
          size="small"
          onClick={() => setStaged(initStagedConfig(data, slotCount))}
          disabled={!hasChanges || busy}
        >
          Reset
        </Button>
        {hasChanges && (
          <Typography variant="caption" color="text.secondary">
            Unsaved changes
          </Typography>
        )}
        <TxStatus tx={saveStatus} successText="Plot configuration saved." />
      </Stack>

      {picker && (
        <AssetPickerDialog
          key={picker}
          open
          kind={picker}
          deedUid={deed.deed_uid}
          onClose={() => setPicker(null)}
          onPick={handlePick}
        />
      )}

      {workerOpen && (
        <WorkerSelectDialog
          open
          deed={deed}
          username={username}
          emptySlots={emptyWorkerSlots}
          excludeUids={excludeUids}
          buildingRules={buildingRules}
          isRentable={isRentable}
          hasOtherPlayersOrders={hasOtherPlayersOrders}
          onClose={() => setWorkerOpen(false)}
          onConfirm={handleWorkerConfirm}
        />
      )}
    </Box>
  );
}
