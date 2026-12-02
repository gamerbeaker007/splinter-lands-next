"use client";

import { formatCompactNumber } from "@/lib/formatters";
import { groupResources } from "@/lib/shared/resourceGroups";
import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import { ResourceSupplyOverview } from "@/types/resourceSupplyOverview";
import {
  Box,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import { Fragment, useState } from "react";

const fmt = (value: number | null) =>
  value === null
    ? "–"
    : formatCompactNumber(value, { maximumFractionDigits: 2 });

const COLUMNS: { label: string; help: string }[] = [
  { label: "Supply yesterday", help: "Measured total supply (regions + hub)" },
  { label: "Supply today", help: "Measured total supply (regions + hub)" },
  { label: "Net change", help: "Measured: today − yesterday" },
  {
    label: "Production",
    help: "Estimate: worksite output over the day (mean of both days' rates)",
  },
  {
    label: "Total consumption",
    help: "Derived: yesterday + production − today. Jumps with harvest timing.",
  },
  {
    label: "Total (7d avg)",
    help: "Mean total consumption over the last 7 days that have one",
  },
  {
    label: "Worksites",
    help: "Estimate: worksite consumption over the day",
  },
  {
    label: "Other (7d avg)",
    help: "Total (7d avg) − worksite consumption: buildings, worker orders…",
  },
];

export function SupplyConsumptionTable({
  data,
}: {
  data: ResourceSupplyOverview[];
}) {
  const dates = data
    .filter((entry) =>
      Object.values(entry.resource).some((row) => row.net_change !== null)
    )
    .map((entry) => entry.date)
    .reverse();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked && dates.includes(picked) ? picked : dates[0];
  const entry = data.find((e) => e.date === date);

  return (
    <Box mt={4}>
      <Box
        display="flex"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        gap={2}
        mb={1}
      >
        <Typography variant="h5">
          Consumption from the supply balance
        </Typography>
        {dates.length > 0 && (
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel id="supply-table-date">Date</InputLabel>
            <Select
              labelId="supply-table-date"
              label="Date"
              value={date}
              onChange={(e) => setPicked(e.target.value)}
            >
              {dates.map((d) => (
                <MenuItem key={d} value={d}>
                  {d}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      </Box>
      <Typography variant="body2" color="text.secondary" mb={2}>
        Total consumption = yesterday&apos;s supply + production − today&apos;s
        supply. Supply is measured; production and worksite consumption are
        estimates.
      </Typography>

      {!entry ? (
        <Typography color="text.secondary">
          Needs supply snapshots on two consecutive days.
        </Typography>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Resource</TableCell>
                {COLUMNS.map((col) => (
                  <TableCell key={col.label} align="right">
                    <Tooltip title={col.help}>
                      <span>{col.label}</span>
                    </Tooltip>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {groupResources(Object.keys(entry.resource)).map((group) => (
                <Fragment key={group.id}>
                  <TableRow>
                    <TableCell
                      colSpan={COLUMNS.length + 1}
                      sx={{ fontWeight: "bold", bgcolor: "action.hover" }}
                    >
                      {group.label}
                    </TableCell>
                  </TableRow>
                  {group.symbols.map((symbol) => {
                    const row = entry.resource[symbol];
                    const yesterday =
                      row.total_supply !== null && row.net_change !== null
                        ? row.total_supply - row.net_change
                        : null;
                    const cells = [
                      yesterday,
                      row.total_supply,
                      row.net_change,
                      row.window_production,
                      row.implied_consume,
                      row.implied_consume_7d,
                      row.window_worksite_consume,
                      row.other_consume_7d,
                    ];
                    return (
                      <TableRow key={symbol}>
                        <TableCell>
                          <Box display="flex" alignItems="center" gap={1}>
                            {resourceIconSrc(symbol) && (
                              <Box
                                component="img"
                                src={resourceIconSrc(symbol)}
                                alt=""
                                sx={{
                                  width: 18,
                                  height: 18,
                                  objectFit: "contain",
                                }}
                              />
                            )}
                            {symbol}
                          </Box>
                        </TableCell>
                        {cells.map((value, i) => (
                          <TableCell
                            key={COLUMNS[i].label}
                            align="right"
                            sx={{
                              fontFamily: "monospace",
                              color:
                                value !== null && value < 0
                                  ? "error.main"
                                  : undefined,
                            }}
                          >
                            {fmt(value)}
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
