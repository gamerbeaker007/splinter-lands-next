"use client";

import ResourceActionDialog from "@/components/land-manager/harvest/ResourceActionDialog";
import { PageLoadError } from "@/components/land-manager/shared/PageLoadErrors";
import CustomIconSpinner from "@/components/ui/loaders/CustomIconSpinner";
import { renderResourceChip } from "@/components/ui/resource/Resource";
import { Resource } from "@/constants/resource/resource";
import { useAsyncData } from "@/hooks/useAsyncData";
import { saveLandManagerConfig } from "@/lib/backend/actions/land-manager/config-actions";
import { formatCompactNumber } from "@/lib/formatters";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import {
  getOwnedResources,
  getPlayerQueuedResourceTotals,
} from "@/lib/frontend/land-buildings-data";
import {
  getBulkRegionData,
  getWalletTokenBalances,
} from "@/lib/frontend/land-data";
import { RegionOption } from "@/lib/shared/regions/regionOptions";
import { groupResources } from "@/lib/shared/resourceGroups";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { REGIONAL_RESOURCES } from "@/lib/shared/statics";
import { LandManagerOwnedRegion } from "@/types/landManager";
import {
  Alert,
  Box,
  Button,
  CardActionArea,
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
import { useState, type ReactNode } from "react";

interface Props {
  regions: LandManagerOwnedRegion[];
  enabledRegions: number[];
  refreshKey?: number;
  /** Always every region, no region chips or toggle (Buildings page). */
  fixedAll?: boolean;
  /** Extra cards after the wallet balances (Buildings page: PB items). */
  children?: ReactNode;
}

// SPS is produced but never held as a regional balance, so it has nothing to
// sum here. DEC, CINDER, and VOUCHER are wallet-level balances; RESEARCHP is
// lifetime research, not the spendable RESEARCH balance.
const NOT_SUMMED = new Set(["SPS", "DEC", "CINDER", "VOUCHER", "RESEARCHP"]);
const DEC_SYMBOL = "DEC";
const CINDER_SYMBOL = "CINDER";
const VOUCHER_SYMBOL = "VOUCHER";

/**
 * Every resource to sum: the produced ones always (0 included), plus anything
 * else a selected region holds (bars, planks, foods, stones, AURA, …).
 */
function summaryResources(
  balances: Record<string, Record<string, number>>
): string[] {
  const held = Object.values(balances).flatMap((balance) =>
    Object.entries(balance)
      .filter(([, amount]) => amount > 0)
      .map(([symbol]) => symbol)
  );
  return [...new Set([...REGIONAL_RESOURCES, "RESEARCH", ...held])].filter(
    (symbol) => !NOT_SUMMED.has(symbol)
  );
}

/** Slow enough that the Save / Reset buttons visibly ease in. */
const DIRTY_ANIMATION_MS = 600;

const sortedKey = (regions: number[]) =>
  [...regions].sort((a, b) => a - b).join(",");

const toRegionOption = (r: LandManagerOwnedRegion): RegionOption => ({
  uid: r.region_uid,
  number: r.region_number,
  name: r.name,
});

interface RegionData {
  regions: RegionOption[];
  balances: Record<string, Record<string, number>>;
}

async function loadEnabledRegionData(
  enabled: RegionOption[]
): Promise<RegionData> {
  const bulk = enabled.length
    ? await getBulkRegionData(enabled.map((r) => r.uid))
    : { balances: {} };
  return { regions: enabled, balances: bulk.balances ?? {} };
}

/**
 * Every region holding anything, plots or not. The production overview only
 * lists regions with a plot, so balances come from `/land/resources/owned`
 * (one all-resources read, memoised unless `fresh`).
 */
async function loadAllRegionData(
  withPlots: RegionOption[],
  fresh: boolean
): Promise<RegionData> {
  const owned = await getOwnedResources(undefined, fresh);
  const regions = new Map<string, RegionOption>(
    [...withPlots, ...owned.regions].map((r) => [r.uid, r])
  );
  return {
    regions: [...regions.values()].sort((a, b) => a.number - b.number),
    balances: owned.balances,
  };
}

interface RegionAmount {
  name: string;
  regionNumber: number;
  amount: number;
}

export default function RegionResourceSummary({
  regions,
  enabledRegions,
  refreshKey = 0,
  fixedAll = false,
  children,
}: Props) {
  const { auth, config, setConfig, triggerRefresh } = useLandManagerContext();
  const router = useRouter();
  const username = auth.username ?? "";

  const enabledKey = sortedKey(enabledRegions);

  // Local, unsaved region selection; null while it matches the saved config.
  const [draft, setDraft] = useState<number[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Show every region's resources, not just the enabled ones.
  const [showAllToggle, setShowAll] = useState(false);
  const showAll = fixedAll || showAllToggle;
  const [actionSymbol, setActionSymbol] = useState<string | null>(null);
  const selection = draft ?? enabledRegions;
  const selected = new Set(selection);
  const dirty = draft !== null && sortedKey(draft) !== enabledKey;

  const enabledOptions = regions
    .filter((r) => enabledRegions.includes(r.region_number))
    .map(toRegionOption);
  const enabledUidKey = enabledOptions.map((r) => r.uid).join(",");

  // Previous balances stay on screen while a refresh loads.
  const {
    data,
    loading,
    error: balanceError,
  } = useAsyncData(
    `${refreshKey}|${username}|${showAll}|${enabledUidKey}`,
    async () => {
      const [regionData, walletBalances] = await Promise.all([
        showAll
          ? loadAllRegionData(regions.map(toRegionOption), refreshKey > 0)
          : loadEnabledRegionData(enabledOptions),
        username
          ? getWalletTokenBalances(username, ["DEC", "CINDER", "VOUCHER"])
          : Promise.resolve({ DEC: 0, CINDER: 0, VOUCHER: 0 }),
      ]);
      return {
        ...regionData,
        dec: walletBalances.DEC ?? 0,
        cinder: walletBalances.CINDER ?? 0,
        voucher: walletBalances.VOUCHER ?? 0,
      };
    },
    { errorMessage: "Failed to load harvest balances" }
  );
  const { data: queuedResourceTotals, error: queueError } = useAsyncData(
    username && fixedAll
      ? `work-order-resource-totals|${username}|${refreshKey}`
      : null,
    () => getPlayerQueuedResourceTotals(username),
    {
      keepPreviousData: false,
      errorMessage: "Failed to load queued work orders",
    }
  );
  const visibleRegions: RegionOption[] = data?.regions ?? enabledOptions;
  const balances: Record<string, Record<string, number>> = data?.balances ?? {};
  const dec = data?.dec ?? null;
  const cinder = data?.cinder ?? null;
  const voucher = data?.voucher ?? null;
  const resourceGroups = groupResources(summaryResources(balances));

  /** Only the regions holding the resource. */
  const breakdownFor = (symbol: string): RegionAmount[] =>
    visibleRegions
      .map((region) => ({
        name: region.name,
        regionNumber: region.number,
        amount: balances[region.uid]?.[symbol] ?? 0,
      }))
      .filter((region) => region.amount > 0);

  const totalFor = (symbol: string) =>
    breakdownFor(symbol).reduce((sum, r) => sum + r.amount, 0);

  const queuedFor = (symbol: string): number | null => {
    if (!fixedAll || queueError || !queuedResourceTotals) return null;
    return queuedResourceTotals[symbol] ?? 0;
  };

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
    <Paper variant="outlined" sx={{ p: 2, mb: fixedAll ? 0 : 2 }}>
      {!fixedAll && (
        <>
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
            <Button
              size="small"
              variant={showAll ? "contained" : "outlined"}
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll ? "Show enabled" : "Show all"}
            </Button>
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
        </>
      )}

      <PageLoadError error={balanceError} />
      <PageLoadError error={queueError} />

      <Box
        aria-busy={loading}
        sx={{ position: "relative", minHeight: loading ? 150 : undefined }}
      >
        <Stack direction="row" gap={1} flexWrap="wrap" inert={loading}>
          {data && (
            <>
              {resourceGroups.map((group) => (
                <CardGroup key={group.id} label={group.label}>
                  {group.symbols.map((symbol) => (
                    <ResourceSummaryCard
                      key={symbol}
                      symbol={symbol}
                      total={totalFor(symbol)}
                      breakdown={breakdownFor(symbol)}
                      queuedAmount={queuedFor(symbol)}
                      onClick={
                        symbol === "RESEARCH"
                          ? undefined
                          : () => setActionSymbol(symbol)
                      }
                    />
                  ))}
                </CardGroup>
              ))}
              <CardGroup label="Player balance">
                <ResourceSummaryCard
                  symbol={DEC_SYMBOL}
                  total={dec ?? 0}
                  queuedAmount={queuedFor(DEC_SYMBOL)}
                />
                <ResourceSummaryCard
                  symbol={CINDER_SYMBOL}
                  total={cinder ?? 0}
                  queuedAmount={queuedFor(CINDER_SYMBOL)}
                />
                <ResourceSummaryCard
                  symbol={VOUCHER_SYMBOL}
                  total={voucher ?? 0}
                  queuedAmount={queuedFor(VOUCHER_SYMBOL)}
                  onClick={
                    fixedAll && username
                      ? () => setActionSymbol(VOUCHER_SYMBOL)
                      : undefined
                  }
                />
                {children}
              </CardGroup>
            </>
          )}
        </Stack>
        {loading && (
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              bgcolor: "rgba(17, 24, 39, 0.28)",
              backdropFilter: "blur(1px)",
              borderRadius: 1,
              zIndex: 2,
            }}
          >
            <CustomIconSpinner
              label={data ? "Refreshing balances…" : "Loading balances…"}
              size={100}
            />
          </Box>
        )}
      </Box>
      {actionSymbol && (
        <ResourceActionDialog
          open
          username={username}
          symbol={actionSymbol}
          regions={visibleRegions}
          refreshKey={refreshKey}
          poolOnly={actionSymbol === VOUCHER_SYMBOL}
          onClose={() => setActionSymbol(null)}
          onSuccess={triggerRefresh}
        />
      )}
    </Paper>
  );
}

/** A border around a group's cards, with its name in the border. */
function CardGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Box
      component="fieldset"
      sx={{
        m: 0,
        px: 1,
        pt: 0.25,
        pb: 1,
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
      }}
    >
      <Typography
        component="legend"
        variant="caption"
        color="text.secondary"
        sx={{ px: 0.5 }}
      >
        {label}
      </Typography>
      <Stack direction="row" gap={1} flexWrap="wrap">
        {children}
      </Stack>
    </Box>
  );
}

interface CardProps {
  symbol: string;
  total: number;
  breakdown?: RegionAmount[];
  queuedAmount?: number | null;
  /** Makes the card clickable. */
  onClick?: () => void;
}

function ResourceSummaryCard({
  symbol,
  total,
  breakdown,
  queuedAmount = null,
  onClick,
}: CardProps) {
  const content = (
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
      <Box
        minWidth={0}
        sx={{
          minHeight: 60,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <Typography variant="caption" color="text.secondary" display="block">
          {symbol}
        </Typography>
        <Typography variant="body2" fontWeight="bold">
          {formatCompactNumber(total)}
        </Typography>
        {queuedAmount !== null && queuedAmount > 0 ? (
          <Stack
            direction="row"
            alignItems="center"
            gap={0.5}
            title="Received amount from unclaimed work orders"
            aria-label={`Received from unclaimed work orders: ${formatCompactNumber(queuedAmount)}`}
          >
            <Typography variant="caption" color="text.secondary" noWrap>
              (
              {formatCompactNumber(queuedAmount + total, {
                maximumFractionDigits: 2,
              })}
              )
            </Typography>
          </Stack>
        ) : (
          <Box aria-hidden="true" sx={{ height: 20 }} />
        )}
      </Box>
    </Paper>
  );
  const card = onClick ? (
    <CardActionArea
      onClick={onClick}
      sx={{ width: "auto", borderRadius: 1 }}
      aria-label={
        symbol === VOUCHER_SYMBOL ? "Open voucher pool actions" : undefined
      }
    >
      {content}
    </CardActionArea>
  ) : (
    content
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
