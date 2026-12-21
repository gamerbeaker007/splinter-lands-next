"use client";

import BuildingImageLabel from "@/components/buildings/BuildingImageLabel";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import { getUpgradeCalculatorData } from "@/lib/frontend/upgrade-calculator-data";
import { formatNumber } from "@/lib/formatters";
import {
  findCatalogBuilding,
  type BuildingCatalog,
} from "@/lib/shared/buildings/building-catalog";
import {
  affinityOfTerrain,
  buildingDefinitions,
  buildingImageSrc,
} from "@/lib/shared/buildings/building-data";
import {
  amountsByName,
  catalogSymbolNames,
  planBuildingUpgrade,
  UpgradePlanError,
  type UpgradePlan,
  type UpgradePlanInput,
  type UpgradeProducer,
} from "@/lib/shared/buildings/upgrade-plan";
import { Refresh as RefreshIcon } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import { useMemo, useRef, useState } from "react";
import { toBuildingRow, type BuildingRow } from "../buildings/buildingRows";
import InventoryEditor from "./InventoryEditor";
import UpgradePlanView from "./UpgradePlanView";

/** Wallet (player balance) items construction takes; the rest are region resources. */
const WALLET_SYMBOLS = ["DEC", "VOUCHER", "CINDER"];

const definitionByShorthand = new Map<
  string,
  (typeof buildingDefinitions)[number]
>(buildingDefinitions.map((definition) => [definition.shorthand, definition]));

function plotLabel(row: BuildingRow): string {
  return `${row.name} L${row.level} · #${row.regionNumber}-${row.tractNumber}-${row.plotNumber}`;
}

function toProducer(
  row: BuildingRow,
  names: Record<string, string>
): UpgradeProducer | null {
  const definition = definitionByShorthand.get(row.shorthand);
  const affinity = affinityOfTerrain(row.biome);
  if (!definition || !affinity || row.constructionState !== null) return null;
  return {
    key: String(row.plotId),
    building: definition.id,
    label: plotLabel(row),
    level: row.level,
    affinity: affinity.id,
    ppPerHour: row.ppPerHour,
    ppDiscount: row.ppDiscount,
    specializations: row.specializations.map((s) => names[s] ?? s),
  };
}

/** The plan, or why the selection can't be planned (bad level, missing data). */
function tryPlan(
  input: UpgradePlanInput
): { plan: UpgradePlan } | { error: string } {
  try {
    return { plan: planBuildingUpgrade(input) };
  } catch (e) {
    if (e instanceof UpgradePlanError) return { error: e.message };
    throw e;
  }
}

export default function UpgradeCalculatorPage({
  catalog,
}: {
  catalog: BuildingCatalog;
}) {
  const { auth, refreshKey } = useLandManagerContext();
  const names = useMemo(() => catalogSymbolNames(catalog), [catalog]);
  const walletSymbols = useMemo(
    () => [
      ...WALLET_SYMBOLS,
      ...Object.keys(names).filter((symbol) => symbol.includes(".")),
    ],
    [names]
  );

  const freshRef = useRef(false);
  const username = auth.username?.toLowerCase() ?? null;
  const { data, loading, error, refetch } = useAsyncData(
    username ? `upgrade-calculator|${username}|${refreshKey}` : null,
    () => {
      const fresh = freshRef.current;
      freshRef.current = false;
      return getUpgradeCalculatorData(walletSymbols, fresh);
    },
    { errorMessage: "Failed to load your land data" }
  );

  const rows = useMemo(() => {
    const buildings = data?.buildings;
    if (!buildings?.player) return [];
    const context = {
      player: buildings.player,
      nowMs: buildings.readAt,
      timeCrystalPp: buildings.workOrders.time_crystal_value,
    };
    return buildings.buildings.map((deed) =>
      toBuildingRow(
        deed,
        buildings.plots[deed.plot_id] ?? null,
        context,
        buildings.constructions[deed.plot_id] ?? null
      )
    );
  }, [data]);
  const producers = useMemo(
    () =>
      rows
        .map((row) => toProducer(row, names))
        .filter((p): p is UpgradeProducer => p !== null),
    [rows, names]
  );

  const [plotId, setPlotId] = useState<number | null>(null);
  const [targetLevel, setTargetLevel] = useState<number | null>(null);
  const [overrides, setOverrides] = useState<Record<string, number>>({});

  const selected = rows.find((row) => row.plotId === plotId) ?? null;
  const selectedProducer = producers.find((p) => p.key === String(plotId));
  const catalogBuilding = selectedProducer
    ? findCatalogBuilding(catalog, selectedProducer.building)
    : null;
  const maxLevel = catalogBuilding?.levels.at(-1)?.level ?? 0;
  /** The definition's file name: `BuildingRow.image` is already resolved. */
  const selectedImage = selected
    ? (definitionByShorthand.get(selected.shorthand)?.image ?? "")
    : "";
  const target =
    selected && targetLevel !== null && targetLevel > selected.level
      ? targetLevel
      : null;

  const heldInventory = useMemo(
    () => (data?.inventory ? amountsByName(data.inventory, names) : null),
    [data, names]
  );
  const poolInventory = useMemo(
    () =>
      data?.poolInventory ? amountsByName(data.poolInventory, names) : null,
    [data, names]
  );
  /** Regions + wallet + unlocked pool liquidity; null when nothing was read. */
  const liveInventory = useMemo(() => {
    if (!heldInventory && !poolInventory) return null;
    const total = { ...(heldInventory ?? {}) };
    for (const [name, amount] of Object.entries(poolInventory ?? {})) {
      total[name] = (total[name] ?? 0) + amount;
    }
    return total;
  }, [heldInventory, poolInventory]);
  const inventory = useMemo(
    () => ({ ...(liveInventory ?? {}), ...overrides }),
    [liveInventory, overrides]
  );
  const ratesPerHour = useMemo(
    () => (data?.ratesPerHour ? amountsByName(data.ratesPerHour, names) : null),
    [data, names]
  );

  const result =
    selected && selectedProducer && target !== null
      ? tryPlan({
          catalog,
          building: selectedProducer.building,
          affinity: selectedProducer.affinity,
          currentLevel: selected.level,
          targetLevel: target,
          constructionPpPerHour:
            selected.ppPerHour > 0 ? selected.ppPerHour : null,
          inventory,
          producers,
          ratesPerHour,
        })
      : null;

  const upgradable = rows.filter(
    (row) =>
      row.constructionState === null && definitionByShorthand.has(row.shorthand)
  );
  const underConstruction = rows.filter(
    (row) => row.constructionState !== null
  );

  const readTime = data
    ? new Date(data.readAt).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <Stack spacing={2}>
      <Stack direction="row" alignItems="center" spacing={2} flexWrap="wrap">
        <Typography variant="h5" component="h1" sx={{ flexGrow: 1 }}>
          Upgrade Calculator
        </Typography>
        {loading && <CircularProgress size={18} />}
        {readTime && !loading && (
          <Typography variant="body2" color="text.secondary">
            Land data read at {readTime}
          </Typography>
        )}
        <Button
          size="small"
          startIcon={<RefreshIcon />}
          disabled={loading || !username}
          onClick={() => {
            freshRef.current = true;
            void refetch();
          }}
        >
          Refresh
        </Button>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        Pick one of your buildings and a target level. The plan totals every
        level in between, the blueprints, and every work order down to the
        resources your worksites produce, less what you already hold, and
        estimates the time from your own buildings and worksites.
      </Typography>

      {!username && (
        <Alert severity="info">
          Log in to plan upgrades for your buildings.
        </Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {data?.buildingsError && (
        <Alert severity="warning">
          Buildings: {data.buildingsError} Buildings that could not be read are
          missing from the list and as work order producers.
        </Alert>
      )}
      {data?.ratesError && (
        <Alert severity="warning">
          Worksite production: {data.ratesError} Collection times can&apos;t be
          estimated.
        </Alert>
      )}
      {data?.inventoryError && (
        <Alert severity="warning">
          Inventory: {data.inventoryError} Enter what you hold below; until then
          it counts as 0.
        </Alert>
      )}
      {data?.poolError && (
        <Alert severity="warning">
          Liquidity pools: {data.poolError} Resources you hold in pools are not
          counted.
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box
          display="grid"
          gridTemplateColumns={{ xs: "1fr", sm: "2fr 1fr" }}
          gap={2}
        >
          <FormControl fullWidth disabled={upgradable.length === 0}>
            <InputLabel id="upgrade-building-label">Building</InputLabel>
            <Select
              labelId="upgrade-building-label"
              label="Building"
              value={plotId ?? ""}
              onChange={(event) => {
                const next = Number(event.target.value);
                const row = rows.find((entry) => entry.plotId === next);
                setPlotId(next);
                setTargetLevel(row ? row.level + 1 : null);
              }}
            >
              {upgradable.map((row) => {
                const definition = definitionByShorthand.get(row.shorthand)!;
                const top =
                  findCatalogBuilding(catalog, definition.id).levels.at(-1)
                    ?.level ?? 0;
                return (
                  <MenuItem
                    key={row.plotId}
                    value={row.plotId}
                    disabled={row.level >= top}
                  >
                    <BuildingImageLabel
                      image={definition.image}
                      label={`${plotLabel(row)}${row.level >= top ? " (max level)" : ""}`}
                      size={28}
                    />
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>
          <FormControl fullWidth disabled={!selected}>
            <InputLabel id="upgrade-target-label">Target level</InputLabel>
            <Select
              labelId="upgrade-target-label"
              label="Target level"
              value={target ?? ""}
              onChange={(event) => setTargetLevel(Number(event.target.value))}
            >
              {selected &&
                Array.from(
                  { length: Math.max(0, maxLevel - selected.level) },
                  (_, i) => selected.level + 1 + i
                ).map((level) => (
                  <MenuItem key={level} value={level}>
                    Level {level}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
        </Box>
        {data && upgradable.length === 0 && !data.buildingsError && (
          <Typography variant="body2" color="text.secondary" mt={1}>
            You own no finished buildings.
          </Typography>
        )}
        {underConstruction.length > 0 && (
          <Typography variant="body2" color="text.secondary" mt={1}>
            {underConstruction.length} building
            {underConstruction.length === 1 ? " is" : "s are"} under
            construction: not upgradable or usable for work orders until done.
          </Typography>
        )}
        {selected && selectedProducer && (
          <Stack direction="row" spacing={3} mt={2} flexWrap="wrap">
            <Box
              component="img"
              src={buildingImageSrc(selectedImage)}
              alt=""
              sx={{ width: 48, height: 48, objectFit: "contain" }}
            />
            <Typography variant="body2">
              Level {selected.level} · {selectedProducer.affinity} affinity
              <br />
              {formatNumber(selected.ppPerHour)} PP/h (used for its construction
              time)
            </Typography>
          </Stack>
        )}
      </Paper>

      {result && "error" in result && (
        <Alert severity="error">{result.error}</Alert>
      )}
      {result && "plan" in result && selected && (
        <>
          <InventoryEditor
            plan={result.plan}
            held={heldInventory}
            pools={poolInventory}
            overrides={overrides}
            onChange={setOverrides}
          />
          <UpgradePlanView
            key={`${selected.plotId}|${target}`}
            plan={result.plan}
            buildingName={selected.name}
            buildingImage={selectedImage}
            currentLevel={selected.level}
            targetLevel={target!}
            haveRates={ratesPerHour !== null}
          />
        </>
      )}
    </Stack>
  );
}
