"use client";

import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import BulkActionPanel from "@/components/land-manager/harvest/BulkActionPanel";
import MythicOverview from "@/components/land-manager/harvest/MythicOverview";
import RegionOverview from "@/components/land-manager/harvest/RegionOverview";
import RegionResourceSummary from "@/components/land-manager/harvest/RegionResourceSummary";
import TodayPanel from "@/components/land-manager/shared/TodayPanel";
import {
  PageLoadError,
  PageLoadErrors,
} from "@/components/land-manager/shared/PageLoadErrors";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useProductionOverview } from "@/hooks/useProductionOverview";
import { useTodayPanelData } from "@/hooks/useTodayPanelData";
import { getPlayerMythicDeeds } from "@/lib/frontend/land-data";
import { formatNumber } from "@/lib/formatters";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import { harvestRewardsByTransaction } from "@/lib/shared/harvestRewards";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SettingsIcon from "@mui/icons-material/Settings";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";

function ProductionOverviewLoading() {
  return (
    <Stack direction="row" alignItems="center" gap={1} mb={2}>
      <CircularProgress size={16} />
      <Typography variant="body2" color="text.secondary">
        Loading the production overview… for large accounts this can take up to
        a minute.
      </Typography>
    </Stack>
  );
}

export default function HarvestPage() {
  const {
    auth,
    config,
    allRegions,
    refreshKey,
    triggerRefresh,
    openConfigDialog,
  } = useLandManagerContext();

  // Shared with the alerts provider, which already started it in the shell.
  const production = useProductionOverview();
  const productionRegions = production.regions;
  const productionPending =
    production.loading && productionRegions.length === 0;

  // Kept across refreshes (keepPreviousData), as the old effect never reset it.
  const { data: allMythicDeeds, error: mythicError } = useAsyncData(
    `mythic-deeds:${refreshKey}`,
    () => getPlayerMythicDeeds(),
    { errorMessage: "Failed to load mythic deeds" }
  );

  const enabledMythicDeeds =
    allMythicDeeds?.filter((d) =>
      config.enabled_regions.includes(d.region_number)
    ) ?? null;

  const donation = config.donation;
  const donationEnabled = donation.enabled && donation.pct > 0;
  const username = auth.username ?? "";
  const today = useTodayPanelData(username, refreshKey);
  const harvestRewards = harvestRewardsByTransaction(
    today.data?.harvest?.harvest_transactions ?? [],
    today.txResults
  );
  const mythicRewards = harvestRewardsByTransaction(
    today.data?.mythicHarvest?.transactions ?? [],
    today.txResults
  );

  return (
    <PageLoadErrors>
      <RegionResourceSummary
        regions={allRegions}
        enabledRegions={config.enabled_regions}
        refreshKey={refreshKey}
      />
      <PageLoadError error={mythicError} />
      <PageLoadError error={production.error} />

      {config.enabled_regions.length <= 0 && (
        <Alert severity="error">
          No regions enabled. Please select regions first.
        </Alert>
      )}

      {config.enabled_regions.length > 0 && (
        <>
          <Stack direction="row" alignItems="center" mb={1.5}>
            {donationEnabled ? (
              <Tooltip
                title={
                  <Stack spacing={1} sx={{ py: 0.5 }}>
                    <Typography variant="body2" fontWeight={700}>
                      Donation {donation.pct}%
                    </Typography>
                    <Typography variant="caption" fontWeight={700}>
                      Daily caps
                    </Typography>
                    <Stack spacing={0.5}>
                      {Object.keys(donation.daily_caps ?? {}).map((symbol) => {
                        const cap = Number(donation.daily_caps?.[symbol] ?? 0);
                        return (
                          <Stack
                            key={symbol}
                            direction="row"
                            alignItems="center"
                            spacing={0.75}
                          >
                            <Box
                              component="img"
                              src={resourceIconSrc(symbol)}
                              alt={symbol}
                              sx={{ width: 16, height: 16 }}
                            />
                            <Typography variant="caption">
                              {formatNumber(cap)}
                            </Typography>
                          </Stack>
                        );
                      })}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      Donation applies to all harvest operations and can be
                      adjusted in the config.
                    </Typography>
                  </Stack>
                }
              >
                <Chip
                  size="small"
                  label="Donation Enabled"
                  sx={{
                    fontWeight: 600,
                    bgcolor: "success.main",
                    color: "common.white",
                  }}
                />
              </Tooltip>
            ) : (
              <Chip
                size="small"
                label="Donation Disabled"
                sx={{
                  fontWeight: 600,
                  bgcolor: "warning.main",
                  color: "common.white",
                }}
              />
            )}
            <IconButton
              size="small"
              sx={{ ml: 1, textTransform: "none" }}
              onClick={() => openConfigDialog("donation")}
            >
              <SettingsIcon fontSize="small" />
            </IconButton>
          </Stack>

          {productionPending && <ProductionOverviewLoading />}

          <BulkActionPanel
            username={username}
            regions={productionRegions}
            enabledRegions={config.enabled_regions}
            strategies={config.make_harvestable_strategies}
            donation={config.donation}
            postHarvestStrategy={config.post_harvest_strategy}
            postHarvestExcludedResources={
              config.post_harvest_excluded_resources
            }
            postHarvestSellPct={config.post_harvest_sell_pct}
            postHarvestPoolPct={config.post_harvest_pool_pct}
            postHarvestTransferRegionUid={
              config.post_harvest_transfer_region_uid
            }
            topUpPoolStrategies={config.top_up_pool_strategies}
            hasMythics={
              enabledMythicDeeds !== null && enabledMythicDeeds.length > 0
            }
            onSuccess={triggerRefresh}
            harvestRewards={harvestRewards}
            mythicRewards={mythicRewards}
          />

          {/* Both panes start closed. Their content stays mounted, so the data is
          already loaded (and kept fresh on refresh) when one is opened. */}
          <Accordion sx={{ mt: 2 }} disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography fontWeight={600}>
                View today&apos;s processed action results
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <TodayPanel today={today} />
            </AccordionDetails>
          </Accordion>

          <Accordion sx={{ mt: 1 }} disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography fontWeight={600}>
                View detailed harvest overview
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              {!mythicError && <MythicOverview deeds={enabledMythicDeeds} />}

              {productionPending ? (
                <ProductionOverviewLoading />
              ) : (
                <RegionOverview
                  username={username}
                  regions={productionRegions}
                  enabledRegions={config.enabled_regions}
                  donation={config.donation}
                  refreshKey={refreshKey}
                />
              )}
            </AccordionDetails>
          </Accordion>
        </>
      )}
    </PageLoadErrors>
  );
}
