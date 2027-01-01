"use client";

import BlueprintPicker, {
  type BlueprintPickerBuilding,
} from "@/components/buildings/BlueprintPicker";
import { resourceName } from "@/components/resource/ResourceLabel";
import { useAsyncData } from "@/hooks/useAsyncData";
import { getOwnedResources } from "@/lib/frontend/land-buildings-data";
import {
  getCinderBalance,
  getTimeCrystalBalance,
} from "@/lib/frontend/land-data";
import { buildingDefinitions } from "@/lib/shared/buildings/building-data";
import { blueprintTargets } from "@/lib/shared/buildings/building-static";
import {
  isRecipeSpecialized,
  levelInfo,
  recipesForBiome,
  type WorkOrderCatalog,
  type WorkOrderRecipe,
} from "@/lib/shared/buildings/work-order-catalog";
import {
  estimateWorkOrderTime,
  maxEndDateFor,
  maxSpendableTimeCrystals,
  maxWorkOrderQty,
  queueWaitHours,
  workOrderFood,
  WORK_ORDER_MIN_QTY,
  WORK_ORDER_TRANSPORT_FEE,
  workOrderFitIssue,
  workOrderInput,
  workOrderOutput,
  workOrderPp,
  workOrderQtyForNet,
  roundQty,
} from "@/lib/shared/buildings/work-order-estimate";
import { formatHours } from "@/lib/formatters";
import {
  regionOptionLabel,
  type RegionOption,
} from "@/lib/shared/regions/regionOptions";
import { buildPlaceWorkOrderOp } from "@/lib/shared/operations/opBuilders";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { type ReactNode, useState } from "react";
import type { WorkOrderTarget } from "./buildingRows";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import GetResourcesDialog from "./GetResourcesDialog";
import TxStatus from "./TxStatus";
import { useTxBroadcast } from "./useTxBroadcast";

interface Props {
  target: WorkOrderTarget;
  player: string;
  catalog: WorkOrderCatalog;
  /** Item and quantity chosen before (the candidate search). */
  presetSymbol?: string;
  presetQty?: number;
  /** Region to pay inputs and food from, when the player has one there. */
  presetSourceRegionUid?: string;
  onClose: () => void;
  onPlaced: () => void;
}

// Work order quantities have 3 decimals.
const fmt = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 3 });

function ItemIcon({ symbol, size = 22 }: { symbol: string; size?: number }) {
  return (
    <Box
      component="img"
      src={resourceIconUrl(symbol)}
      alt=""
      aria-hidden="true"
      sx={{ width: size, height: size, objectFit: "contain" }}
    />
  );
}

/** Why a recipe can't be picked on this building; null when it can. */
function lockReason(
  recipe: WorkOrderRecipe,
  recipes: WorkOrderRecipe[],
  target: WorkOrderTarget
): string | null {
  if (recipe.unlocksAt > target.level) return `Level ${recipe.unlocksAt}`;
  if (!isRecipeSpecialized(recipe, recipes, target.specializations)) {
    return "Not specialised";
  }
  return null;
}

type BlueprintTargets = ReturnType<typeof blueprintTargets>;

/** The blueprint recipes as picker options, by the building they construct. */
function blueprintOptions(
  blueprints: WorkOrderRecipe[],
  targets: BlueprintTargets,
  disabledReason: (recipe: WorkOrderRecipe) => string | null
): BlueprintPickerBuilding[] {
  return buildingDefinitions.flatMap((building) => {
    const levels = blueprints
      .filter((r) => targets.get(r.symbol)?.shorthand === building.shorthand)
      .map((r) => ({
        level: targets.get(r.symbol)!.level,
        disabledReason: disabledReason(r),
      }))
      .sort((a, b) => a.level - b.level);
    return levels.length > 0
      ? [
          {
            key: building.shorthand,
            name: building.name,
            image: building.image,
            levels,
          },
        ]
      : [];
  });
}

interface Need {
  key: string;
  symbol: string;
  amount: number;
  /** Paid from the region's resources (so the region balance applies). */
  region: boolean;
}

/**
 * Inputs plus food, with a symbol used twice (e.g. GRAIN) summed into one
 * line. `food` is already cut by the Time Crystals (`workOrderFood`).
 */
function needsOf(recipe: WorkOrderRecipe, qty: number, food: number): Need[] {
  const merged = new Map<string, Need>();
  const add = (symbol: string, amount: number, region: boolean) => {
    if (amount <= 0) return;
    const key = `${region ? "LR" : "PB"}:${symbol}`;
    const prev = merged.get(key);
    merged.set(key, {
      key,
      symbol,
      amount: (prev?.amount ?? 0) + amount,
      region,
    });
  };
  for (const input of recipe.inputs) {
    add(input.symbol, workOrderInput(input.qty, qty), input.type === "LR");
  }
  add(recipe.foodSymbol, food, true);
  return [...merged.values()];
}

/** A region dropdown with its explanation behind an info icon. */
function RegionSelect({
  label,
  value,
  disabled,
  onChange,
  info,
  helperText,
  children,
}: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (uid: string) => void;
  info: string;
  helperText?: string;
  children: ReactNode;
}) {
  return (
    <Stack direction="row" spacing={1} alignItems="flex-start">
      <TextField
        select
        size="small"
        label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        helperText={helperText}
        fullWidth
      >
        {children}
      </TextField>
      <Tooltip title={info}>
        <InfoOutlinedIcon
          fontSize="small"
          color="action"
          sx={{ mt: 1, cursor: "help" }}
        />
      </Tooltip>
    </Stack>
  );
}

export default function PlaceWorkOrderDialog({
  target,
  player,
  catalog,
  presetSymbol,
  presetQty,
  presetSourceRegionUid,
  onClose,
  onPlaced,
}: Props) {
  const building = catalog[target.shorthand];
  const level = levelInfo(building, target.level);
  const recipes = recipesForBiome(building, target.biome);
  const enabled = (symbol: string | undefined) => {
    const r = recipes.find((x) => x.symbol === symbol);
    return r && !lockReason(r, recipes, target) ? r : undefined;
  };
  const firstEnabled =
    enabled(presetSymbol) ??
    recipes.find((r) => !lockReason(r, recipes, target));
  const [symbol, setSymbol] = useState(firstEnabled?.symbol ?? "");
  // What the player wants to end up with; the order quantity follows from it.
  const [wanted, setWanted] = useState(presetQty ?? 1);
  const [crystals, setCrystals] = useState(0);
  const [now] = useState(() => Date.now());
  const [getResources, setGetResources] = useState(false);
  const { config, allRegions } = useLandManagerContext();
  const tx = useTxBroadcast(player, onPlaced);

  const recipe = recipes.find((r) => r.symbol === symbol);
  // Runology Tower blueprints are picked by target building and level.
  const targets = blueprintTargets(catalog);
  const items = recipes.filter((r) => !targets.has(r.symbol));
  const blueprints = recipes.filter((r) => targets.has(r.symbol));
  const selectedBlueprint = targets.get(symbol);
  // Finished orders keep their spot until they are claimed.
  const maxQueue = target.maxQueueSize ?? level?.maxQueueSize;
  const queueFull = maxQueue !== undefined && target.queue.length >= maxQueue;

  // Where the player holds the recipe's region resources (and its output),
  // across every region, so each choice can say whether it holds enough.
  const ownedSymbols = recipe
    ? [
        ...new Set([
          ...recipe.inputs.filter((i) => i.type === "LR").map((i) => i.symbol),
          recipe.foodSymbol,
          ...(recipe.type === "LR" ? [recipe.symbol] : []),
        ]),
      ].sort()
    : [];
  const owned = useAsyncData(
    ownedSymbols.length > 0
      ? `owned-resources|${ownedSymbols.join(",")}`
      : null,
    // Live: these balances decide whether Place is enabled (pre-broadcast).
    () => getOwnedResources(ownedSymbols, true),
    { errorMessage: "Failed to load your resources", keepPreviousData: true }
  );
  // The regions you produce in, plus every region holding any of them.
  const knownRegions = new Map<string, RegionOption>([
    ...allRegions.map(
      (r) =>
        [
          r.region_uid,
          { uid: r.region_uid, number: r.region_number, name: r.name },
        ] as const
    ),
    ...(owned.data?.regions ?? []).map((r) => [r.uid, r] as const),
  ]);
  const playerUids = [...knownRegions.values()]
    .sort((a, b) => a.number - b.number)
    .map((r) => r.uid);
  // Picked by the player; until then the best region is chosen for them.
  const [sourcePick, setSourcePick] = useState<string | null>(null);
  // The output stays in the building's region unless moved (5% transport).
  const [destUid, setDestUid] = useState(target.regionUid);
  // PB items go to the player's balance (inventory): no region, no transport.
  const toBalance = recipe?.type === "PB";
  const fees = {
    taxRate: target.taxRate,
    rentRate: target.rentRate,
    differentRegion: !toBalance && destUid !== target.regionUid,
  };
  // The order is sized so that, after SPL's tax / transport / rent (each
  // rounded up to 0.001), the player keeps at least what they asked for.
  const wantedNet = roundQty(Math.max(0, wanted || 0));
  const orderQty = recipe ? workOrderQtyForNet({ ...fees, net: wantedNet }) : 0;
  const waitHours = queueWaitHours(target.queue, now);
  const crystalBalance = useAsyncData(
    `time-crystal-balance|${player}`,
    () => getTimeCrystalBalance(player),
    { errorMessage: "Failed to load Time Crystal balance" }
  );
  /** Crystals, time, food and resources for an order of `qty`. */
  const planOrder = (r: WorkOrderRecipe, qty: number) => {
    const ppRequired = workOrderPp(r, qty, level?.ppDiscount ?? 0);
    const maxCrystals = maxSpendableTimeCrystals(
      ppRequired,
      target.timeCrystalPp,
      crystalBalance.data
    );
    const usedCrystals = Math.min(
      Math.max(0, Math.floor(crystals) || 0),
      maxCrystals
    );
    const estimate = estimateWorkOrderTime({
      ppRequired,
      ppPerHour: target.ppPerHour,
      timeCrystals: usedCrystals,
      timeCrystalPp: target.timeCrystalPp,
      waitHours,
    });
    const foodAmount = estimate
      ? workOrderFood(r.foodPerUnit, qty, estimate, target.foodDiscount ?? 0)
      : null;
    return {
      maxCrystals,
      usedCrystals,
      estimate,
      foodAmount,
      needs: foodAmount !== null ? needsOf(r, qty, foodAmount) : [],
    };
  };
  const {
    maxCrystals,
    usedCrystals,
    estimate,
    foodAmount,
    needs,
  }: ReturnType<typeof planOrder> = recipe
    ? planOrder(recipe, orderQty)
    : {
        maxCrystals: 0,
        usedCrystals: 0,
        estimate: null,
        foodAmount: null,
        needs: [],
      };

  const taxRate = target.taxRate;
  const output = workOrderOutput({ ...fees, qty: orderQty });
  // Checked like SPL's Work Orders screen: the order quantity against the
  // building's min/max items, the run after Time Crystals against its max hours.
  const fitIssue = !recipe
    ? null
    : wantedNet <= 0
      ? "Enter how much you want to receive"
      : workOrderFitIssue(orderQty, estimate?.runHours ?? 0, target.limits);

  const foodWithoutDiscount =
    recipe && estimate
      ? workOrderFood(recipe.foodPerUnit, orderQty, estimate)
      : null;
  const foodSaved =
    foodAmount !== null && foodWithoutDiscount !== null
      ? roundQty(foodWithoutDiscount - foodAmount)
      : null;
  const cinderNeed = needs.find(
    (need) => !need.region && need.symbol === "CINDER"
  );
  // By recipe, not by amount: Max needs the balance at any quantity.
  const usesCinder = !!recipe?.inputs.some(
    (i) => i.type !== "LR" && i.symbol === "CINDER"
  );
  const cinderBalance = useAsyncData(
    usesCinder ? `cinder-balance|${player}|${symbol}` : null,
    () => getCinderBalance(player),
    {
      errorMessage: "Failed to load Cinder balance",
      keepPreviousData: false,
    }
  );
  // The region overview only lists resources the region holds, so a missing
  // symbol means 0 once the balances are loaded; null while unknown.
  const shortIn = (uid: string): Need[] | null => {
    if (!owned.data) return null;
    const balance = owned.data.balances[uid] ?? {};
    return needs.filter((n) => n.region && (balance[n.symbol] ?? 0) < n.amount);
  };
  const covers = (uid: string | undefined) =>
    !!uid && playerUids.includes(uid) && shortIn(uid)?.length === 0;
  const sourceUid =
    sourcePick ??
    [presetSourceRegionUid, target.regionUid, ...playerUids].find(covers) ??
    [presetSourceRegionUid, target.regionUid].find(
      (uid) => !!uid && playerUids.includes(uid)
    ) ??
    playerUids[0] ??
    target.regionUid;
  const regionBalance = owned.data
    ? (owned.data.balances[sourceUid] ?? {})
    : null;
  const have = (need: Need): number | null => {
    if (need.region) {
      return regionBalance ? (regionBalance[need.symbol] ?? 0) : null;
    }
    return need.symbol === "CINDER" ? (cinderBalance.data ?? null) : null;
  };
  const short = shortIn(sourceUid) ?? [];
  const cinderShort =
    !!cinderNeed &&
    cinderBalance.data !== undefined &&
    cinderBalance.data < cinderNeed.amount;
  const cinderBalanceUnknown =
    usesCinder &&
    (cinderBalance.data === undefined ||
      cinderBalance.loading ||
      cinderBalance.error !== null);
  const balancesUnknown =
    !regionBalance || owned.loading || cinderBalanceUnknown;
  // The largest order the input region (and Cinder balance) pays for with the
  // chosen crystals, within the owner's limits; null while balances load.
  const maxOrderQty = (() => {
    if (!recipe || balancesUnknown) return null;
    const { limits } = target;
    const qty = maxWorkOrderQty((q) => {
      const plan = planOrder(recipe, q);
      if (!plan.estimate) return false;
      if (limits && plan.estimate.runHours > limits.maxHours) return false;
      return plan.needs.every(
        (need) => (have(need) ?? Infinity) >= need.amount
      );
    }, limits?.maxItems);
    return qty >= Math.max(WORK_ORDER_MIN_QTY, limits?.minItems ?? 0) ? qty : 0;
  })();
  // The field holds what the player receives, so Max fills in the net.
  const maxNet =
    maxOrderQty === null
      ? null
      : workOrderOutput({ ...fees, qty: maxOrderQty }).net;
  const maxHint =
    maxNet === null
      ? "Your balances are not loaded"
      : maxNet > 0
        ? `Receive ${fmt(maxNet)} (order ${fmt(maxOrderQty ?? 0)}): the most your input region's resources and the building's limits allow`
        : "No order possible with the input region's resources and the building's limits";
  const sourceNote = (uid: string) => {
    const missing = shortIn(uid);
    if (!missing) return "";
    return missing.length === 0
      ? "has everything"
      : `short: ${missing.map((n) => n.symbol).join(", ")}`;
  };
  const destChoices = [
    target.regionUid,
    ...playerUids.filter((uid) => uid !== target.regionUid),
  ];
  const regionLabel = (uid: string) => {
    const region = knownRegions.get(uid);
    return region ? regionOptionLabel(region) : uid;
  };
  const fee = `${fmt(WORK_ORDER_TRANSPORT_FEE * 100)}%`;

  const place = () => {
    if (!recipe || !estimate) return;
    return tx.run([
      buildPlaceWorkOrderOp(player, {
        plotId: target.plotId,
        symbol: recipe.symbol,
        qty: orderQty,
        timeCrystals: usedCrystals,
        sourceRegionUid: sourceUid,
        // Like SPL's screen: no destination for items, and the rent agreed
        // to (per-mille) on someone else's building.
        destRegionUid: toBalance ? undefined : destUid,
        maxRentInt: target.isOwn
          ? undefined
          : Math.round(target.rentRate * 1000),
        maxEndDate: maxEndDateFor(new Date(), estimate.totalHours),
      }),
    ]);
  };

  return (
    <Dialog
      open
      onClose={tx.busy ? undefined : onClose}
      maxWidth={false}
      fullWidth
      // Wide enough for the Mill's 7 foods in one row.
      slotProps={{ paper: { sx: { maxWidth: 780 } } }}
    >
      <DialogTitle>
        Work order — {target.name} L{target.level} (plot {target.plotId})
        {!target.isOwn && (
          <Typography variant="body2" color="text.secondary">
            {target.owner}&apos;s building in {target.regionUid} · rent{" "}
            {fmt(target.rentRate * 100)}%
          </Typography>
        )}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          {queueFull && (
            <Alert severity="warning">
              Queue is full ({target.queue.length}/{maxQueue}).
              {target.finishedCount > 0 &&
                (target.isOwn
                  ? " Claim the finished orders to free their spots."
                  : " Finished orders wait to be claimed.")}
            </Alert>
          )}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            alignItems="flex-start"
            spacing={1}
          >
            <ToggleButtonGroup
              exclusive
              size="small"
              value={symbol}
              disabled={tx.busy}
              onChange={(_, next: string | null) => next && setSymbol(next)}
              sx={{ flexWrap: "wrap", gap: 0.5 }}
            >
              {items.map((r) => {
                const reason = lockReason(r, recipes, target);
                return (
                  <ToggleButton
                    key={r.symbol}
                    value={r.symbol}
                    disabled={reason !== null}
                    sx={{
                      flexDirection: "column",
                      textTransform: "none",
                      minWidth: 84,
                      gap: 0.25,
                    }}
                  >
                    <ItemIcon symbol={r.symbol} size={32} />
                    <Typography variant="caption" lineHeight={1.1}>
                      {resourceName(r.symbol)}
                    </Typography>
                    {reason && (
                      <Typography variant="caption" fontSize={10}>
                        {reason}
                      </Typography>
                    )}
                  </ToggleButton>
                );
              })}
            </ToggleButtonGroup>
            {blueprints.length > 0 && (
              <BlueprintPicker
                label="Building"
                buildings={blueprintOptions(blueprints, targets, (r) =>
                  r.unlocksAt > target.level
                    ? `needs ${building?.name ?? "building"} level ${r.unlocksAt}`
                    : lockReason(r, recipes, target)
                )}
                value={
                  selectedBlueprint
                    ? {
                        building: selectedBlueprint.shorthand,
                        level: selectedBlueprint.level,
                      }
                    : null
                }
                disabled={tx.busy}
                onSelect={(choice) => {
                  const next = blueprints.find((r) => {
                    const t = targets.get(r.symbol);
                    return (
                      t?.shorthand === choice.building &&
                      t.level === choice.level
                    );
                  });
                  if (next) setSymbol(next.symbol);
                }}
              />
            )}
          </Stack>
          <Stack direction="row" spacing={2}>
            <Stack
              direction="row"
              alignItems="flex-start"
              sx={{ width: "100%" }}
            >
              <TextField
                size="small"
                type="number"
                label={`You want to receive${symbol ? ` (${symbol})` : ""}`}
                value={wanted}
                disabled={tx.busy}
                onChange={(e) => setWanted(Number(e.target.value))}
                helperText={
                  recipe && wantedNet > 0 ? `Order: ${fmt(orderQty)}` : " "
                }
                slotProps={{ htmlInput: { min: 0.001, step: 0.001 } }}
                fullWidth
                sx={{
                  "& .MuiOutlinedInput-root": {
                    borderTopRightRadius: 0,
                    borderBottomRightRadius: 0,
                  },
                }}
              />
              <Tooltip title={maxHint}>
                {/* A disabled button fires no hover events; the span does. */}
                <span>
                  <Button
                    variant="outlined"
                    disabled={tx.busy || !maxNet}
                    onClick={() => maxNet && setWanted(maxNet)}
                    sx={{
                      height: 40,
                      ml: "-1px",
                      borderTopLeftRadius: 0,
                      borderBottomLeftRadius: 0,
                    }}
                  >
                    Max
                  </Button>
                </span>
              </Tooltip>
            </Stack>
            <TextField
              size="small"
              type="number"
              label={`Time Crystals (max ${maxCrystals})`}
              value={usedCrystals}
              disabled={tx.busy || crystalBalance.data === undefined}
              error={crystalBalance.error !== null}
              helperText={
                crystalBalance.error ??
                (crystalBalance.data === undefined
                  ? "Checking Time Crystal balance…"
                  : `Owned: ${fmt(crystalBalance.data)} TC`)
              }
              onChange={(e) =>
                setCrystals(
                  Math.min(
                    maxCrystals,
                    Math.max(0, Math.floor(Number(e.target.value) || 0))
                  )
                )
              }
              slotProps={{ htmlInput: { min: 0, max: maxCrystals } }}
              fullWidth
            />
          </Stack>

          <Stack spacing={1.5}>
            <RegionSelect
              label="Input"
              value={sourceUid}
              disabled={tx.busy}
              onChange={setSourcePick}
              info="Regional inputs and food are taken from this region. Cinder inputs are paid from your player balance. Listed: the regions you produce in and every region holding this recipe's resources; the first one with everything is picked."
              helperText={
                owned.loading
                  ? "Reading your resources…"
                  : (owned.error ?? undefined)
              }
            >
              {(playerUids.length > 0 ? playerUids : [sourceUid]).map((uid) => (
                <MenuItem key={uid} value={uid}>
                  <Stack>
                    <span>{regionLabel(uid)}</span>
                    {sourceNote(uid) && (
                      <Typography
                        variant="caption"
                        color={covers(uid) ? "success.main" : "text.secondary"}
                      >
                        {sourceNote(uid)}
                      </Typography>
                    )}
                  </Stack>
                </MenuItem>
              ))}
            </RegionSelect>
            <RegionSelect
              label="Output"
              value={toBalance ? "balance" : destUid}
              disabled={tx.busy || toBalance}
              onChange={setDestUid}
              info={
                toBalance
                  ? `${symbol} is an item: it goes to your balance (inventory), not to a region, so there is no transport fee.`
                  : `When done, the output stays in the building's region (${target.regionUid}) for free. Moving it to another region costs a ${fee} transport fee.`
              }
            >
              {toBalance && (
                <MenuItem value="balance">Your balance (inventory)</MenuItem>
              )}
              {!toBalance &&
                destChoices.map((uid) => (
                  <MenuItem key={uid} value={uid}>
                    {uid === target.regionUid
                      ? `Leave in ${regionLabel(uid)} (building's region)`
                      : `${regionLabel(uid)} (+${fee} fee)`}
                  </MenuItem>
                ))}
            </RegionSelect>
          </Stack>

          <Paper variant="outlined" sx={{ p: 1.5 }}>
            <Stack spacing={1.25}>
              <Stack direction="row" spacing={1} alignItems="center">
                <ItemIcon symbol="TC" />
                <Typography variant="subtitle2">
                  {estimate ? formatHours(estimate.totalHours) : "–"}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {estimate
                    ? `queue ${formatHours(estimate.waitHours)} + run ${formatHours(estimate.runHours)} (estimate)`
                    : "no production power on this plot"}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <ItemIcon symbol={symbol} />
                <Typography variant="subtitle2">
                  Order makes {fmt(orderQty)} → you receive {fmt(output.net)}{" "}
                  {symbol}
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary">
                tax {fmt(output.tax)} ({fmt(taxRate * 100)}%) · transport{" "}
                {fmt(output.transport)} · rent {fmt(output.rent)}
                {!target.isOwn &&
                  ` (${fmt(target.rentRate * 100)}%, locked: SPL refuses the order if the owner raises it)`}
              </Typography>
              {recipe && foodAmount !== null && foodSaved !== null && (
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <ItemIcon symbol={recipe.foodSymbol} size={20} />
                  <Typography variant="caption" color="text.secondary">
                    Food: {fmt(foodAmount)} {recipe.foodSymbol} ·{" "}
                    {target.foodDiscount === null
                      ? "worker discount unknown; estimate assumes 0%"
                      : target.foodDiscount < 0
                        ? `${fmt(-target.foodDiscount * 100)}% discount · ${fmt(foodSaved)} ${recipe.foodSymbol} saved`
                        : target.foodDiscount > 0
                          ? `${fmt(target.foodDiscount * 100)}% more · ${fmt(-foodSaved)} ${recipe.foodSymbol} extra`
                          : `0% discount · ${fmt(foodSaved)} ${recipe.foodSymbol} saved`}
                  </Typography>
                </Stack>
              )}
              <Stack spacing={0.5}>
                <Typography variant="caption" color="text.secondary">
                  Needed / available (region or player balance)
                </Typography>
                <Stack direction="row" gap={1.5} flexWrap="wrap">
                  {needs.map((need) => {
                    const held = have(need);
                    const color =
                      held === null
                        ? "text.primary"
                        : held >= need.amount
                          ? "success.main"
                          : "error.main";
                    return (
                      <Stack
                        key={need.key}
                        direction="row"
                        spacing={0.5}
                        alignItems="center"
                      >
                        <ItemIcon symbol={need.symbol} size={20} />
                        <Typography variant="body2" sx={{ color }}>
                          {fmt(need.amount)}
                          {held !== null && ` / ${fmt(held)}`}
                        </Typography>
                      </Stack>
                    );
                  })}
                </Stack>
                {cinderNeed && cinderBalance.loading && (
                  <Typography variant="caption" color="text.secondary">
                    Loading Cinder wallet balance…
                  </Typography>
                )}
              </Stack>
            </Stack>
          </Paper>
          {fitIssue && <Alert severity="warning">{fitIssue}.</Alert>}
          {short.length > 0 && (
            <Alert severity="warning">
              Not enough in the region: {short.map((s) => s.symbol).join(", ")}.
            </Alert>
          )}
          {cinderBalance.error && (
            <Alert severity="error">
              Could not load your Cinder balance: {cinderBalance.error}
            </Alert>
          )}
          {cinderShort && cinderNeed && (
            <Alert severity="warning">
              Not enough Cinder in your player balance: need{" "}
              {fmt(cinderNeed.amount)}, have {fmt(cinderBalance.data ?? 0)}.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <TxStatus tx={tx} successText="Work order placed." />
        <Button onClick={onClose} disabled={tx.busy}>
          {tx.confirmed ? "Close" : "Cancel"}
        </Button>
        {!tx.confirmed && short.length > 0 && (
          <Button
            variant="outlined"
            color="warning"
            onClick={() => setGetResources(true)}
            disabled={tx.busy}
          >
            Get resources
          </Button>
        )}
        {!tx.confirmed && (
          <Button
            variant="contained"
            onClick={place}
            disabled={
              tx.busy ||
              !recipe ||
              !estimate ||
              queueFull ||
              fitIssue !== null ||
              balancesUnknown ||
              short.length > 0 ||
              cinderShort
            }
          >
            {tx.busy ? "Placing…" : "Place work order"}
          </Button>
        )}
      </DialogActions>
      {getResources && (
        <GetResourcesDialog
          username={player}
          regionUid={sourceUid}
          // Every regional input, not only the short ones: inputs already
          // there stay reserved, so a swap never spends one to buy another.
          needs={needs
            .filter((n) => n.region)
            .map((n) => ({ symbol: n.symbol, amount: n.amount }))}
          strategies={config.make_harvestable_strategies}
          onClose={() => setGetResources(false)}
          onDone={() => {
            setGetResources(false);
            owned.refetch();
          }}
        />
      )}
    </Dialog>
  );
}
