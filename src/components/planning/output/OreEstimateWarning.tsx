"use client";

import {
  ORE_SPLIT_FULL_BASE_PP,
  ORE_SPLIT_RANGES,
  oreShareRange,
} from "@/lib/shared/oreSplit";
import { ResourceLabel } from "@/components/resource/ResourceLabel";
import { formatInt } from "@/lib/formatters";
import { ORE_RESOURCES } from "@/lib/shared/statics";
import { ResourceWithDEC } from "@/types/productionInfo";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import { useState } from "react";

/** True for the individual ores, whose planned amounts are an estimate. */
export const isEstimatedOre = (symbol: string) =>
  ORE_RESOURCES.includes(symbol);

/** Base PP columns of the example table (120K is past the 100K cap). */
export const ORE_EXAMPLE_BASE_PP = [5_000, 20_000, 50_000, 120_000];

const pct = (share: number) =>
  `${Number.parseFloat((share * 100).toFixed(2))}%`;

type Props = {
  /** This plot's estimated ore rows, shown in the dialog when given. */
  rows?: readonly ResourceWithDEC[];
  /** Heading above `rows`. */
  rowsTitle?: string;
};

/**
 * Clickable warning marking ore amounts as an estimate. The dialog explains
 * the random split, the minimum case the planner uses and example ranges.
 */
export default function OreEstimateWarning({
  rows,
  rowsTitle = "This plot (minimum case, per hour)",
}: Props) {
  const [open, setOpen] = useState(false);
  const ores = Object.keys(ORE_SPLIT_RANGES);
  const estimate = (rows ?? []).filter((row) => isEstimatedOre(row.resource));

  return (
    <>
      <Tooltip title="Estimated ore split — click for details" arrow>
        <IconButton
          size="small"
          aria-label="Estimated ore amount"
          onClick={() => setOpen(true)}
          sx={{ p: 0.25, color: "warning.main" }}
        >
          <WarningAmberIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Tooltip>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md">
        <DialogTitle>Estimated ore split</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" paragraph>
            The total ore is exact: boosted PP × 0.0005 per hour, after the
            region tax. How that ore splits into Iron, Tin, Copper, Rhodium and
            Vanadium is random on every harvest. Each ore&apos;s share lies in a
            range that moves linearly with the plot&apos;s base PP, from its
            baseline at 0 base PP to its range at{" "}
            {formatInt(ORE_SPLIT_FULL_BASE_PP)} base PP. A higher base PP shifts
            the split toward the rarer ores.
          </Typography>
          <Typography variant="body2" paragraph>
            The planner uses the <strong>minimum case</strong>: every ore rarer
            than Iron at the bottom of its range and Iron taking the rest. Rarer
            ores are worth more, so the ore amounts and the Net DEC are a
            conservative estimate; actual results are usually higher.
          </Typography>

          {estimate.length > 0 && (
            <>
              <Typography variant="subtitle2" fontWeight={700}>
                {rowsTitle}
              </Typography>
              <Table size="small" sx={{ mb: 2, maxWidth: 360 }}>
                <TableBody>
                  {estimate.map((row) => (
                    <TableRow key={row.resource}>
                      <TableCell>
                        <ResourceLabel symbol={row.resource} />
                      </TableCell>
                      <TableCell align="right">
                        {row.amount.toFixed(3)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          )}

          <Typography variant="subtitle2" fontWeight={700}>
            Example ranges by base PP
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Ore</TableCell>
                {ORE_EXAMPLE_BASE_PP.map((pp) => (
                  <TableCell key={pp} align="right">
                    {pp / 1000}K Base PP
                    {pp > ORE_SPLIT_FULL_BASE_PP ? "*" : ""}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {ores.map((ore) => (
                <TableRow key={ore}>
                  <TableCell>
                    <ResourceLabel symbol={ore} />
                  </TableCell>
                  {ORE_EXAMPLE_BASE_PP.map((pp) => {
                    const [min, max] = oreShareRange(ore, pp);
                    return (
                      <TableCell key={pp} align="right">
                        {pct(min)}–{pct(max)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Typography variant="caption" color="text.secondary">
            * Above {formatInt(ORE_SPLIT_FULL_BASE_PP)} base PP the ranges stay
            at their {formatInt(ORE_SPLIT_FULL_BASE_PP)} values.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
