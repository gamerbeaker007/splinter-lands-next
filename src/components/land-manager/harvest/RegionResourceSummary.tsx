"use client";

import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { renderResourceChip } from "@/components/ui/resource/Resource";
import { Resource } from "@/constants/resource/resource";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  getBulkRegionData,
  getWalletTokenBalances,
} from "@/lib/frontend/land-data";
import { saveLandManagerConfig } from "@/lib/backend/actions/land-manager/config-actions";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import { formatCompactNumber } from "@/lib/formatters";
import { resourceRank } from "@/lib/shared/resourceGroups";
import { REGIONAL_RESOURCES } from "@/lib/shared/statics";
import { SplProductionOverviewRegion } from "@/types/spl/landManager";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  Grow,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface Props {
  regions: SplProductionOverviewRegion[];
  enabledRegions: number[];
  refreshKey?: number;
}

// SPS is produced but never held as a regional balance, so it has nothing to
// sum here. DEC and Cinder are wallet-level balances with no regional
// breakdown. RESEARCH is a region's progress, not a resource.
const NOT_SUMMED = new Set(["SPS", "DEC", "CINDER", "RESEARCH"]);
const DEC_SYMBOL = "DEC";
const CINDER_SYMBOL = "CINDER";

/**
 * Every resource to sum: the produced ones always (0 included), plus anything
 * else a selected region holds (bars, planks, foods, stones, AURA, …), in
 * the supply page's group order.
 */
function summaryResources(
  balances: Record<string, Record<string, number>>
): string[] {
  const held = Object.values(balances).flatMap((balance) =>
    Object.entries(balance)
      .filter(([, amount]) => amount > 0)
      .map(([symbol]) => symbol)
  );
  return [...new Set([...REGIONAL_RESOURCES, ...held])]
    .filter((symbol) => !NOT_SUMMED.has(symbol))
    .sort((a, b) => resourceRank(a) - resourceRank(b));
}

/** Slow enough that the Save / Reset buttons visibly ease in. */
const DIRTY_ANIMATION_MS = 600;

const sortedKey = (regions: number[]) =>
  [...regions].sort((a, b) => a - b).join(",");

interface RegionAmount {
  name: string;
  regionNumber: number;
  amount: number;
}

export default function RegionResourceSummary({
  regions,
  enabledRegions,
  refreshKey = 0,
}: Props) {
  const { auth, config, setConfig, triggerRefresh } = useLandManagerContext();
  const router = useRouter();
  const username = auth.username ?? "";

  const enabledKey = sortedKey(enabledRegions);

  // Local, unsaved region selection; null while it matches the saved config.
  const [draft, setDraft] = useState<number[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const selection = draft ?? enabledRegions;
  const selected = new Set(selection);
  const dirty = draft !== null && sortedKey(draft) !== enabledKey;

  const visibleRegions = regions.filter((r) =>
    enabledRegions.includes(r.region_number)
  );
  const visibleUidKey = visibleRegions.map((r) => r.region_uid).join(",");

  // Previous balances stay on screen while a refresh loads.
  const {
    data,
    loading,
    error: balanceError,
  } = useAsyncData(
    `${refreshKey}|${username}|${visibleUidKey}`,
    async () => {
      const [bulk, walletBalances] = await Promise.all([
        visibleUidKey
          ? getBulkRegionData(visibleUidKey.split(","))
          : Promise.resolve({ balances: {} }),
        username
          ? getWalletTokenBalances(username, ["DEC", "CINDER"])
          : Promise.resolve({ DEC: 0, CINDER: 0 }),
      ]);
      return {
        balances: bulk.balances ?? {},
        dec: walletBalances.DEC ?? 0,
        cinder: walletBalances.CINDER ?? 0,
      };
    },
    { errorMessage: "Failed to load harvest balances" }
  );
  const balances: Record<string, Record<string, number>> = data?.balances ?? {};
  const dec = data?.dec ?? null;
  const cinder = data?.cinder ?? null;
  const summarySymbols = summaryResources(balances);

  const breakdownFor = (symbol: string): RegionAmount[] =>
    visibleRegions.map((region) => ({
      name: region.name,
      regionNumber: region.region_number,
      amount: balances[region.region_uid]?.[symbol] ?? 0,
    }));

  const totalFor = (symbol: string) =>
    breakdownFor(symbol).reduce((sum, r) => sum + r.amount, 0);

  const sortedRegions = [...regions].sort(
    (a, b) => a.region_number - b.region_number
  );

  const selectedCount = regions.filter((r) =>
    selected.has(r.region_number)
  ).length;
  const allSelected = regions.length > 0 && selectedCount === regions.length;

  const toggleRegion = (regionNumber: number) =>
    setDraft((prev) => {
      const current = prev ?? enabledRegions;
      return current.includes(regionNumber)
        ? current.filter((n) => n !== regionNumber)
        : [...current, regionNumber];
    });

  // Same behaviour as the config dialog: all selected → deselect all,
  // otherwise (none or some) → select all.
  const toggleAll = () =>
    setDraft(allSelected ? [] : regions.map((r) => r.region_number));

  const reset = () => {
    setDraft(null);
    setSaveError(null);
  };

  const save = async () => {
    if (draft === null) return;
    setSaving(true);
    setSaveError(null);
    const result = await saveLandManagerConfig(draft);
    setSaving(false);
    if (!result.success) {
      setSaveError(result.error ?? "Save failed");
      return;
    }
    setConfig({ ...config, enabled_regions: draft });
    setDraft(null);
    triggerRefresh();
    // Refresh server components so derived panels re-fetch with the new
    // enabled regions — same as saving from the config dialog.
    router.refresh();
  };

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        gap={1}
        mb={1}
      >
        <Stack direction="row" alignItems="center" gap={2} flexWrap="wrap">
          <Typography variant="h6" fontWeight="bold">
            Regions
          </Typography>
          {regions.length > 0 && (
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={allSelected}
                  indeterminate={selectedCount > 0 && !allSelected}
                  onChange={toggleAll}
                  disabled={saving}
                />
              }
              label={
                <Typography variant="body2" fontWeight="bold">
                  {allSelected ? "Deselect all" : "Select all"}
                  <Typography
                    variant="caption"
                    component="span"
                    color="text.secondary"
                    sx={{ ml: 1 }}
                  >
                    {selectedCount} of {regions.length} selected
                  </Typography>
                </Typography>
              }
              sx={{ m: 0 }}
            />
          )}
        </Stack>
      </Stack>

      {saveError && (
        <Alert
          severity="error"
          sx={{ mb: 1 }}
          onClose={() => setSaveError(null)}
        >
          {saveError}
        </Alert>
      )}

      <Stack direction="row" gap={0.75} flexWrap="wrap" mb={2}>
        {sortedRegions.length === 0 ? (
          <Typography variant="caption" color="text.secondary">
            No regions found for this account.
          </Typography>
        ) : (
          sortedRegions.map((region) => {
            const enabled = selected.has(region.region_number);
            return (
              <Tooltip
                key={region.region_uid}
                title={
                  <>
                    Region #{region.region_number} -{" "}
                    <strong>{enabled ? "enabled" : "disabled"}</strong>,
                    {enabled ? " click to disable" : " click to enable"}
                  </>
                }
                placement="top"
                followCursor
              >
                <Chip
                  size="small"
                  label={region.name}
                  clickable={!saving}
                  onClick={
                    saving
                      ? undefined
                      : () => toggleRegion(region.region_number)
                  }
                  color={enabled ? "primary" : "default"}
                  variant={enabled ? "filled" : "outlined"}
                  sx={{
                    fontWeight: enabled ? 700 : 400,
                    opacity: enabled ? 1 : 0.55,
                    borderStyle: enabled ? "solid" : "dashed",
                    color: enabled ? undefined : "text.secondary",
                  }}
                />
              </Tooltip>
            );
          })
        )}
      </Stack>

      <Grow
        in={dirty}
        timeout={DIRTY_ANIMATION_MS}
        style={{ transformOrigin: "left top" }}
        unmountOnExit
      >
        <Stack direction="row" gap={1} mb={1}>
          <Button
            size="small"
            variant="outlined"
            onClick={reset}
            disabled={saving}
          >
            Reset
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={save}
            disabled={saving}
            startIcon={
              saving ? <CircularProgress size={12} color="inherit" /> : null
            }
          >
            Save
          </Button>
        </Stack>
      </Grow>

      {balanceError && (
        <Alert severity="error" sx={{ mb: 1 }}>
          {balanceError}
        </Alert>
      )}

      <Stack direction="row" gap={1} flexWrap="wrap">
        {loading ? (
          <Stack direction="row" alignItems="center" gap={1} sx={{ py: 1 }}>
            <CircularProgress size={16} />
            <Typography variant="caption" color="text.secondary">
              Loading balances…
            </Typography>
          </Stack>
        ) : data ? (
          <>
            {summarySymbols.map((symbol) => (
              <ResourceSummaryCard
                key={symbol}
                symbol={symbol}
                total={totalFor(symbol)}
                breakdown={breakdownFor(symbol)}
              />
            ))}
            <ResourceSummaryCard symbol={DEC_SYMBOL} total={dec ?? 0} />
            <ResourceSummaryCard symbol={CINDER_SYMBOL} total={cinder ?? 0} />
          </>
        ) : null}
      </Stack>
    </Paper>
  );
}

interface CardProps {
  symbol: string;
  total: number;
  breakdown?: RegionAmount[];
}

function ResourceSummaryCard({ symbol, total, breakdown }: CardProps) {
  const card = (
    <Paper
      variant="outlined"
      sx={{
        px: 1.25,
        py: 0.75,
        minWidth: 110,
        display: "flex",
        alignItems: "center",
        gap: 1,
      }}
    >
      <Image
        src={resourceIconUrl(symbol)}
        alt={symbol}
        width={20}
        height={20}
      />
      <Box>
        <Typography variant="caption" color="text.secondary" display="block">
          {symbol}
        </Typography>
        <Typography variant="body2" fontWeight="bold">
          {formatCompactNumber(total)}
        </Typography>
      </Box>
    </Paper>
  );

  if (!breakdown || breakdown.length === 0) return card;

  return (
    <Tooltip
      placement="top"
      title={
        <Stack spacing={0.5} sx={{ py: 0.5 }}>
          <Typography variant="caption" fontWeight={700}>
            {symbol} per region
          </Typography>
          {breakdown.map((r) => (
            <Stack
              key={r.regionNumber}
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              gap={1}
            >
              <Typography variant="caption">{r.name}</Typography>
              {renderResourceChip(symbol as Resource, r.amount)}
            </Stack>
          ))}
        </Stack>
      }
    >
      {card}
    </Tooltip>
  );
}
