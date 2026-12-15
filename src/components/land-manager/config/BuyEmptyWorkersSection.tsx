"use client";

import { FOIL_IDS, foilLabel } from "@/lib/utils/cardUtil";
import {
  BUY_STRATEGY_LABELS,
  BuyConfig,
  BuyStrategy,
  normalizeWorkerBatchSize,
  WORKER_BATCH_SIZE_MAX,
  WORKER_BATCH_SIZE_MIN,
} from "@/types/landManager";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Slider,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";

type LayoutMode = "accordion" | "flat";

interface Props {
  buy: BuyConfig;
  onChange: (buy: BuyConfig) => void;
  layout?: LayoutMode;
}

export default function BuyEmptyWorkersSection({
  buy,
  onChange,
  layout = "accordion",
}: Props) {
  const setNumber = (key: keyof BuyConfig, value: string) => {
    const parsed = Number(value);
    onChange({
      ...buy,
      [key]: Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0,
    });
  };

  const content = (
    <>
      <Typography
        variant="caption"
        color="text.secondary"
        display="block"
        mb={1}
      >
        Strategy and spending caps for buying cards outright into empty worker
        slots on powered plots. Configured separately from renting. Use 0 to
        disable a cap.
      </Typography>

      <FormControl component="fieldset" sx={{ mb: 2 }}>
        <Typography variant="caption" fontWeight="bold" mb={0.5}>
          Strategy
        </Typography>
        <RadioGroup
          value={buy.strategy}
          onChange={(e) =>
            onChange({ ...buy, strategy: e.target.value as BuyStrategy })
          }
        >
          {(Object.entries(BUY_STRATEGY_LABELS) as [BuyStrategy, string][]).map(
            ([value, label]) => (
              <FormControlLabel
                key={value}
                value={value}
                control={<Radio size="small" />}
                label={<Typography variant="body2">{label}</Typography>}
                sx={{ mb: 0.5 }}
              />
            )
          )}
        </RadioGroup>
      </FormControl>

      <Stack gap={0.5} mb={2}>
        <Typography variant="caption" fontWeight="bold">
          Plots per run (batch size):{" "}
          {normalizeWorkerBatchSize(buy.buy_batch_size)}
        </Typography>
        <Slider
          size="small"
          min={WORKER_BATCH_SIZE_MIN}
          max={WORKER_BATCH_SIZE_MAX}
          step={1}
          value={normalizeWorkerBatchSize(buy.buy_batch_size)}
          valueLabelDisplay="auto"
          marks={[
            { value: WORKER_BATCH_SIZE_MIN, label: `${WORKER_BATCH_SIZE_MIN}` },
            { value: WORKER_BATCH_SIZE_MAX, label: `${WORKER_BATCH_SIZE_MAX}` },
          ]}
          onChange={(_, val) =>
            onChange({
              ...buy,
              buy_batch_size: Array.isArray(val) ? val[0] : val,
            })
          }
          sx={{ mx: 1, width: "calc(100% - 16px)" }}
        />
        <Alert severity="info" sx={{ py: 0.5 }}>
          <Typography variant="caption">
            <strong>Smaller batches = better market matches.</strong> Each run
            re-fetches live market data, so processing fewer plots at a time
            catches fresher listings between runs. Each run processes at most
            100 plots.
          </Typography>
        </Alert>
      </Stack>

      <Stack gap={1.5}>
        <TextField
          size="small"
          type="number"
          label="Max total DEC (whole run)"
          value={buy.max_total_dec}
          onChange={(e) => setNumber("max_total_dec", e.target.value)}
          slotProps={{ htmlInput: { min: 0 } }}
          helperText="0 = no limit. Total DEC you'll spend buying cards on this run."
        />
        <TextField
          size="small"
          type="number"
          label="Max DEC per worker"
          value={buy.max_dec_per_worker}
          onChange={(e) => setNumber("max_dec_per_worker", e.target.value)}
          slotProps={{ htmlInput: { min: 0 } }}
          helperText="0 = no limit. Max purchase price for a single card. Card types whose cheapest listing exceeds this are skipped before fetch."
        />
        <TextField
          size="small"
          type="number"
          label="Min land_base_pp per card"
          value={buy.min_land_base_pp}
          onChange={(e) => setNumber("min_land_base_pp", e.target.value)}
          slotProps={{ htmlInput: { min: 0 } }}
          helperText="0 = no minimum. Skip cards whose land_base_pp is below this."
        />
        <FormControl size="small">
          <InputLabel id="buy-min-foil-label">Minimum foil</InputLabel>
          <Select
            labelId="buy-min-foil-label"
            label="Minimum foil"
            value={buy.min_foil}
            onChange={(e) =>
              onChange({ ...buy, min_foil: Number(e.target.value) })
            }
          >
            {FOIL_IDS.map((f) => (
              <MenuItem key={f} value={f}>
                {foilLabel(f)}
              </MenuItem>
            ))}
          </Select>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
            Skip cards whose foil rank is below this. Regular = include all.
          </Typography>
        </FormControl>
      </Stack>

      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        mt={2}
      >
        <Stack>
          <Typography variant="body2" fontWeight="bold">
            Terrain boost only
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Only consider cards that get a positive terrain boost on the target
            plot. Cards with neutral or negative terrain interaction are
            ignored.
          </Typography>
        </Stack>
        <Switch
          checked={buy.terrain_boost_only}
          onChange={(e) =>
            onChange({ ...buy, terrain_boost_only: e.target.checked })
          }
          size="small"
        />
      </Stack>

      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        mt={2}
      >
        <Stack>
          <Typography variant="body2" fontWeight="bold">
            Include buildings
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Also fill empty worker slots on building plots. A building only gets
            workers whose base PP fits under its cap (the lower of its level and
            foreman cap); one without a foreman is skipped. Only ordinary
            workers are bought for a building: it already has its foreman. Only
            ordinary workers are bought for a building: it already has its
            foreman.
          </Typography>
        </Stack>
        <Switch
          checked={buy.include_buildings}
          onChange={(e) =>
            onChange({ ...buy, include_buildings: e.target.checked })
          }
          size="small"
        />
      </Stack>
    </>
  );

  if (layout === "flat") {
    return (
      <Stack>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          Buy Empty Workers - Settings
        </Typography>
        {content}
      </Stack>
    );
  }

  return (
    <Accordion defaultExpanded={false} disableGutters elevation={0}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="subtitle2">
          Buy Empty Workers — Settings
        </Typography>
      </AccordionSummary>
      <AccordionDetails>{content}</AccordionDetails>
    </Accordion>
  );
}
