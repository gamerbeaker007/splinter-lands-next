"use client";

import { formatPlotLabel } from "@/lib/shared/plotLabel";
import { formatHours, formatNumber } from "@/lib/formatters";
import {
  candidateRent,
  type MarketPreference,
} from "@/lib/shared/buildings/upgrade-market";
import { hoursBetweenMs } from "@/lib/shared/buildings/work-order-estimate";
import type { SplBuildingCandidate } from "@/types/spl/buildingWorkOrders";
import {
  Alert,
  CircularProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import ResourceName from "./ResourceName";

/** One item none of the player's buildings can make, and what SPL offers. */
export interface MarketItem {
  name: string;
  /** Display name of the building type that makes it. */
  buildingName: string;
  /** Ranked best first (`rankMarketCandidates`); empty = none open. */
  candidates: SplBuildingCandidate[];
  /** The plot used: the player's pick, else the first ranked. */
  chosenPlotId: number | null;
  error: string | null;
}

interface Props {
  items: MarketItem[];
  player: string;
  nowMs: number;
  loading: boolean;
  preference: MarketPreference;
  onPreference: (preference: MarketPreference) => void;
  /** Pick another candidate for an item; null goes back to the ranked first. */
  onPick: (item: string, plotId: number | null) => void;
}

const pct = (fraction: number) =>
  `${formatNumber(fraction * 100, { maximumFractionDigits: 1 })}%`;

function candidateLabel(c: SplBuildingCandidate, player: string): string {
  const owner = c.building_owner === player ? "yours" : c.building_owner;
  return `L${c.building_level} ${formatPlotLabel(c)} · ${owner} · ${pct(candidateRent(c, player))} rent`;
}

/**
 * Rentable buildings for the items the player can't make themselves (SPL's
 * work order candidates, as on the Buildings page's "All buildings" tab). The
 * plan uses the chosen one's PP, rent and queue instead of the default PP.
 */
export default function MarketSection({
  items,
  player,
  nowMs,
  loading,
  preference,
  onPreference,
  onPick,
}: Props) {
  if (items.length === 0) return null;
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" alignItems="center" gap={2} flexWrap="wrap" mb={1}>
        <Typography fontWeight="bold" sx={{ flexGrow: 1 }}>
          Rent on the market
        </Typography>
        {loading && <CircularProgress size={16} />}
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={preference}
          onChange={(_, next: MarketPreference | null) =>
            next && onPreference(next)
          }
        >
          <ToggleButton value="cheapest">Cheapest</ToggleButton>
          <ToggleButton value="fastest">Fastest</ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      <Alert severity="warning" sx={{ mb: 1 }}>
        You have no building that can make these. The plan uses the{" "}
        {preference === "cheapest"
          ? "lowest-rent building (then the soonest done)"
          : "building SPL expects to finish soonest (then the lowest rent)"}{" "}
        that is for rent with room in its queue. Rent, queues and settings
        change all the time: check the building again before you place the
        order.
      </Alert>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Item</TableCell>
            <TableCell>Building</TableCell>
            <TableCell align="right">Rent</TableCell>
            <TableCell align="right">PP/h</TableCell>
            <TableCell align="right">Queue wait</TableCell>
            <TableCell align="right">SPL est. done in</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((item) => {
            const chosen =
              item.candidates.find((c) => c.plot_id === item.chosenPlotId) ??
              null;
            return (
              <TableRow key={item.name}>
                <TableCell>
                  <ResourceName name={item.name} />
                  <Typography variant="caption" color="text.secondary">
                    {item.buildingName} · {item.candidates.length} open
                  </Typography>
                </TableCell>
                {item.error ? (
                  <TableCell colSpan={5}>
                    <Typography variant="body2" color="error">
                      {item.error} The default PP is used.
                    </Typography>
                  </TableCell>
                ) : !chosen ? (
                  <TableCell colSpan={5}>
                    <Typography variant="body2" color="text.secondary">
                      {loading
                        ? "Searching…"
                        : "No building for rent with room in its queue: the default PP is used."}
                    </Typography>
                  </TableCell>
                ) : (
                  <>
                    <TableCell>
                      <Select
                        size="small"
                        value={chosen.plot_id}
                        onChange={(e) => {
                          const plotId = Number(e.target.value);
                          onPick(
                            item.name,
                            plotId === item.candidates[0]?.plot_id
                              ? null
                              : plotId
                          );
                        }}
                        sx={{ minWidth: 260 }}
                      >
                        {item.candidates.map((c, index) => (
                          <MenuItem key={c.plot_id} value={c.plot_id}>
                            {candidateLabel(c, player)}
                            {index === 0 ? ` (${preference})` : ""}
                          </MenuItem>
                        ))}
                      </Select>
                    </TableCell>
                    <TableCell align="right">
                      {pct(candidateRent(chosen, player))}
                    </TableCell>
                    <TableCell align="right">
                      {formatNumber(chosen.building_work_order_pp, {
                        maximumFractionDigits: 0,
                      })}
                    </TableCell>
                    <TableCell align="right">
                      {formatHours(
                        hoursBetweenMs(
                          nowMs,
                          Date.parse(chosen.expected_start_date)
                        )
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {formatHours(
                        hoursBetweenMs(
                          nowMs,
                          Date.parse(chosen.expected_end_date)
                        )
                      )}
                    </TableCell>
                  </>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Typography variant="caption" color="text.secondary">
        SPL&apos;s estimate is for one order of the amount needed. Rent and the
        kingdom tax are taken from the output, so the plan orders more (and
        needs more inputs) to be left with what the upgrade takes. A rented
        building cooks with its own affinity&apos;s food: if you can&apos;t make
        that food either, it is searched here as well.
      </Typography>
    </Paper>
  );
}
