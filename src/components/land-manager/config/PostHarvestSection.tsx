"use client";

import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import { TRADE_HUB_FEE_PCT } from "@/lib/shared/statics";
import { POST_HARVEST_RESOURCES } from "@/lib/shared/postHarvestResources";
import { groupResources } from "@/lib/shared/resourceGroups";
import {
  DEFAULT_POST_HARVEST_POOL_PCT,
  DEFAULT_POST_HARVEST_SELL_PCT,
  DEFAULT_POST_HARVEST_STRATEGY,
  POST_HARVEST_STRATEGY_LABELS,
  LandManagerOwnedRegion,
  PostHarvestStrategy,
  postHarvestSupportsExclusions,
} from "@/types/landManager";
import { InfoOutlined } from "@mui/icons-material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Checkbox,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Slider,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";

type LayoutMode = "accordion" | "flat";

interface Props {
  strategy: PostHarvestStrategy;
  onStrategyChange: (s: PostHarvestStrategy) => void;
  excludedResources: string[];
  onExcludedChange: (resources: string[]) => void;
  sellPct: number;
  poolPct: number;
  onSellPctChange: (v: number) => void;
  onPoolPctChange: (v: number) => void;
  /** Regions selectable as the `transfer_to_region` destination. */
  regions: LandManagerOwnedRegion[];
  transferRegionUid: string | null;
  onTransferRegionChange: (regionUid: string | null) => void;
  poolResources: string[];
  poolResourcesLoading: boolean;
  poolResourcesError: string | null;
  layout?: LayoutMode;
}

export default function PostHarvestSection({
  strategy,
  onStrategyChange,
  excludedResources,
  onExcludedChange,
  sellPct,
  poolPct,
  onSellPctChange,
  onPoolPctChange,
  regions,
  transferRegionUid,
  onTransferRegionChange,
  poolResources,
  poolResourcesLoading,
  poolResourcesError,
  layout = "accordion",
}: Props) {
  const accumulatePct = Math.max(0, 100 - sellPct - poolPct);
  const selectableUids = regions.map((r) => r.region_uid);
  const hasDestination = selectableUids.includes(transferRegionUid ?? "");
  const excludedGroups = groupResources(
    POST_HARVEST_RESOURCES.filter((resource) =>
      poolResources.includes(resource)
    )
  );

  const content = (
    <>
      <Typography
        variant="caption"
        color="text.secondary"
        display="block"
        mb={1}
      >
        What to do with supported pool resources stored in region storage after
        harvesting. TAX is never included.
      </Typography>
      <FormControl component="fieldset">
        <RadioGroup
          value={strategy}
          onChange={(e) =>
            onStrategyChange(e.target.value as PostHarvestStrategy)
          }
        >
          {(
            Object.entries(POST_HARVEST_STRATEGY_LABELS) as [
              PostHarvestStrategy,
              string,
            ][]
          ).map(([value, label]) => (
            <FormControlLabel
              key={value}
              value={value}
              control={<Radio size="small" />}
              label={<Typography variant="body2">{label}</Typography>}
              sx={{ mb: 0.5 }}
            />
          ))}
        </RadioGroup>
      </FormControl>

      {strategy === "sell_and_pool" && (
        <Box mt={2}>
          <Typography
            variant="caption"
            fontWeight="bold"
            display="block"
            mb={1}
          >
            Split configuration
          </Typography>

          <Stack gap={1.5}>
            <Box>
              <Typography variant="body2" gutterBottom>
                Sell for DEC: {sellPct}%
              </Typography>
              <Slider
                value={sellPct}
                onChange={(_e, v) => {
                  const val = v as number;
                  onSellPctChange(val);
                  if (val + poolPct > 100) onPoolPctChange(100 - val);
                }}
                min={0}
                max={100}
                step={5}
                size="small"
                valueLabelDisplay="auto"
                valueLabelFormat={(v) => `${v}%`}
              />
            </Box>

            <Box>
              <Typography variant="body2" gutterBottom>
                Add to pool (DEC): {poolPct}%
              </Typography>
              <Slider
                value={poolPct}
                onChange={(_e, v) => {
                  const val = v as number;
                  onPoolPctChange(val);
                  if (sellPct + val > 100) onSellPctChange(100 - val);
                }}
                min={0}
                max={100}
                step={5}
                size="small"
                valueLabelDisplay="auto"
                valueLabelFormat={(v) => `${v}%`}
              />
            </Box>

            {accumulatePct > 0 && (
              <Typography variant="body2" color="text.secondary">
                Accumulate (do nothing): {accumulatePct}%
              </Typography>
            )}

            <Stack direction="row" spacing={0.75} alignItems="flex-start">
              <InfoOutlined
                sx={{ fontSize: 14, color: "text.secondary", mt: 0.3 }}
              />
              <Typography variant="caption" color="text.secondary">
                Pool operations use DEC from your wallet. When sell% ≥ pool%,
                sell proceeds typically cover the pool side automatically. If
                pool% exceeds sell%, ensure you hold enough DEC — amounts are
                scaled down proportionally if your balance falls short.
              </Typography>
            </Stack>
          </Stack>
        </Box>
      )}

      {strategy === "transfer_to_region" && (
        <Box mt={2}>
          <Typography
            variant="caption"
            fontWeight="bold"
            display="block"
            mb={1}
          >
            Destination region
          </Typography>
          <FormControl
            size="small"
            sx={{ minWidth: 240 }}
            error={!hasDestination}
          >
            <InputLabel>Transfer to</InputLabel>
            <Select
              value={
                selectableUids.includes(transferRegionUid ?? "")
                  ? transferRegionUid
                  : ""
              }
              label="Transfer to"
              onChange={(e) => onTransferRegionChange(e.target.value || null)}
            >
              {regions.map((r) => (
                <MenuItem key={r.region_uid} value={r.region_uid}>
                  {r.name} ({r.region_uid})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Stack direction="row" spacing={0.75} alignItems="flex-start" mt={1}>
            <InfoOutlined
              sx={{ fontSize: 14, color: "text.secondary", mt: 0.3 }}
            />
            <Typography variant="caption" color="text.secondary">
              Every other region ships its stored resources to this region. The
              destination region keeps its own resources, and cross-region
              transfers pay the {TRADE_HUB_FEE_PCT}% trade-hub fee.
            </Typography>
          </Stack>
          {!hasDestination && (
            <Typography
              variant="caption"
              color="error"
              display="block"
              mt={0.5}
            >
              Pick a destination region — the strategy cannot run without one.
            </Typography>
          )}
        </Box>
      )}

      {postHarvestSupportsExclusions(strategy) && (
        <Box mt={2}>
          <Typography
            variant="caption"
            fontWeight="bold"
            display="block"
            mb={0.5}
          >
            Exclude resources from processing
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            display="block"
            mb={1}
          >
            Checked resources will be kept in storage (accumulated) even when
            the strategy above is active.
          </Typography>
          {poolResourcesLoading ? (
            <Typography variant="caption" color="text.secondary">
              Loading supported pools…
            </Typography>
          ) : poolResourcesError ? (
            <Typography variant="caption" color="error">
              {poolResourcesError}
            </Typography>
          ) : excludedGroups.length === 0 ? (
            <Typography variant="caption" color="text.secondary">
              No supported resource pools are available.
            </Typography>
          ) : (
            <Stack gap={1}>
              {excludedGroups.map((group) => (
                <Box key={group.id}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                  >
                    {group.label}
                  </Typography>
                  <Stack direction="row" flexWrap="wrap" gap={0}>
                    {group.symbols.map((r) => (
                      <Tooltip key={r} title={r}>
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={excludedResources.includes(r)}
                              onChange={() =>
                                onExcludedChange(
                                  excludedResources.includes(r)
                                    ? excludedResources.filter((x) => x !== r)
                                    : [...excludedResources, r]
                                )
                              }
                              size="small"
                            />
                          }
                          label={
                            <Box
                              component="img"
                              src={resourceIconSrc(r)}
                              alt={r}
                              sx={{ width: 18, height: 18 }}
                            />
                          }
                          sx={{ mr: 1 }}
                        />
                      </Tooltip>
                    ))}
                  </Stack>
                </Box>
              ))}
            </Stack>
          )}
        </Box>
      )}
    </>
  );

  if (layout === "flat") {
    return (
      <Box>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          Post-Harvest - Resource Strategy
        </Typography>
        {content}
      </Box>
    );
  }

  return (
    <Accordion defaultExpanded={false} disableGutters elevation={0}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="subtitle2">
          Post-Harvest — Resource Strategy
        </Typography>
      </AccordionSummary>
      <AccordionDetails>{content}</AccordionDetails>
    </Accordion>
  );
}

// Re-export defaults so ConfigDialog doesn't need to import from landManager directly
export {
  DEFAULT_POST_HARVEST_POOL_PCT,
  DEFAULT_POST_HARVEST_SELL_PCT,
  DEFAULT_POST_HARVEST_STRATEGY,
};
