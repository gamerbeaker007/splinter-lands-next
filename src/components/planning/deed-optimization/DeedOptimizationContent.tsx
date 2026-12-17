"use client";

import LandFilterDrawer from "@/components/filter/LandFilterDrawer";
import { DeedOptimizationCard } from "@/components/planning/deed-optimization/DeedOptimizationCard";
import PlayerInput from "@/components/player-overview/PlayerInput";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  FilterProvider,
  useFilters,
} from "@/lib/frontend/context/FilterContext";
import { usePageTitle } from "@/lib/frontend/context/PageTitleContext";
import { usePlayer } from "@/lib/frontend/context/PlayerContext";
import { loadDeedOptimizationData } from "@/lib/frontend/deed-optimization-data";
import { filterDeeds } from "@/lib/filters";
import { formatFixed } from "@/lib/formatters";
import {
  DeedOptimization,
  isOptimizable,
  optimizeDeeds,
  summarizeOptimizations,
} from "@/lib/shared/deedOptimization";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import { useEffect, useMemo, useRef, useState } from "react";

const PAGE_SIZE = 25;

/** The land filters of the deed overview, without sorting (gain decides the order). */
const filterOptions = {
  regions: true,
  tracts: true,
  plots: true,
  attributes: true,
  player: false,
  sorting: false,
  poweredWorkers: true,
};

const SPS_EXCLUDED: readonly string[] = ["SPS"];
const NONE_EXCLUDED: readonly string[] = [];

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, minWidth: 160 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h6">{value}</Typography>
    </Paper>
  );
}

/** Shows PAGE_SIZE plots, and the next PAGE_SIZE whenever the end scrolls into view. */
function OptimizationList({ items }: { items: DeedOptimization[] }) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const hasMore = visible < items.length;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible((v) => v + PAGE_SIZE);
        }
      },
      { rootMargin: "400px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, visible]);

  return (
    <Stack spacing={1.5}>
      {items.slice(0, visible).map((opt) => (
        <DeedOptimizationCard key={opt.deed.deed_uid} opt={opt} />
      ))}
      {hasMore && (
        <Box
          ref={sentinelRef}
          sx={{ display: "flex", justifyContent: "center", py: 2 }}
        >
          <Button onClick={() => setVisible((v) => v + PAGE_SIZE)}>
            Load more ({items.length - visible} remaining)
          </Button>
        </Box>
      )}
    </Stack>
  );
}

export default function DeedOptimizationContent({
  spsRatio,
}: {
  spsRatio: number;
}) {
  usePageTitle("Deed Optimizations");
  const { selectedPlayer } = usePlayer();
  const player = selectedPlayer?.trim().toLowerCase() ?? "";
  // A new player starts with fresh filters (their regions differ).
  return (
    <FilterProvider key={player}>
      <DeedOptimizationView player={player} spsRatio={spsRatio} />
    </FilterProvider>
  );
}

function DeedOptimizationView({
  player,
  spsRatio,
}: {
  player: string;
  spsRatio: number;
}) {
  const { filters } = useFilters();
  const [onlyOptimizable, setOnlyOptimizable] = useState(true);
  const [excludeSps, setExcludeSps] = useState(true);

  const {
    data: input,
    loading,
    error,
    refetch,
  } = useAsyncData(
    player ? `deed-optimizations:${player}` : null,
    () => loadDeedOptimizationData(player),
    { errorMessage: "Failed to load deeds", keepPreviousData: false }
  );

  // Every deed counts for the recipes; the filters pick the plots shown.
  const allOptimizations = useMemo(
    () =>
      input
        ? optimizeDeeds({
            ...input,
            spsRatio,
            excludeResources: excludeSps ? SPS_EXCLUDED : NONE_EXCLUDED,
          })
        : undefined,
    [input, spsRatio, excludeSps]
  );
  const data = useMemo(() => {
    if (!input || !allOptimizations) return undefined;
    const shown = new Set(
      filterDeeds(input.deeds, filters).map((d) => d.deed_uid)
    );
    return allOptimizations.filter((opt) => shown.has(opt.deed.deed_uid));
  }, [input, allOptimizations, filters]);

  const summary = useMemo(
    () => (data ? summarizeOptimizations(data) : null),
    [data]
  );
  const items = useMemo(
    () => (data ? (onlyOptimizable ? data.filter(isOptimizable) : data) : []),
    [data, onlyOptimizable]
  );

  return (
    <Stack spacing={2} mt={2} mb={4}>
      <LandFilterDrawer player={player} filtersEnabled={filterOptions} />
      <Stack
        direction="row"
        spacing={2}
        alignItems="center"
        flexWrap="wrap"
        useFlexGap
      >
        <PlayerInput />
        <FormControlLabel
          control={
            <Switch
              checked={excludeSps}
              onChange={(e) => setExcludeSps(e.target.checked)}
            />
          }
          label="Exclude SPS (Shard Mine) as optimization"
        />
        <FormControlLabel
          control={
            <Switch
              checked={onlyOptimizable}
              onChange={(e) => setOnlyOptimizable(e.target.checked)}
            />
          }
          label="Only plots that can be optimized"
        />
        {data && (
          <Button size="small" onClick={() => refetch()} disabled={loading}>
            Refresh
          </Button>
        )}
      </Stack>

      <Typography variant="body2" color="text.secondary">
        For every worksite plot, the Net DEC per hour of each worksite the plot
        allows, with the workers staked on it now (production after the 10%
        region tax at current prices, minus consumption, assuming the plot is
        fed). Card ability boosts only count for the resource the plot makes
        now. A plot that runs a Shard Mine always shows it as current, also with
        SPS excluded. Keeps, castles and buildings are left out; the cost of
        rebuilding a worksite is not included.
      </Typography>

      {!player && (
        <Alert severity="info">Enter a player to analyse their deeds.</Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {loading && (
        <Stack direction="row" spacing={1} alignItems="center">
          <CircularProgress size={20} />
          <Typography variant="body2">Loading deeds…</Typography>
        </Stack>
      )}

      {summary && !loading && (
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          <SummaryTile label="Worksite plots" value={String(summary.plots)} />
          <SummaryTile
            label="Can be optimized"
            value={String(summary.optimizable)}
          />
          <SummaryTile
            label="Current Net DEC"
            value={`${formatFixed(summary.currentNetDEC * 24, 1)} /day`}
          />
          <SummaryTile
            label="Possible gain"
            value={`+${formatFixed(summary.gainDEC * 24, 1)} /day`}
          />
        </Stack>
      )}

      {data && !loading && items.length === 0 && (
        <Alert severity="success">
          {data.length === 0
            ? "No worksite plots match these filters."
            : "Every plot already runs its most profitable worksite."}
        </Alert>
      )}

      {data && !loading && items.length > 0 && (
        <OptimizationList
          key={`${onlyOptimizable}:${excludeSps}:${JSON.stringify(filters)}`}
          items={items}
        />
      )}
    </Stack>
  );
}
