"use client";

import ScrollableTableContainer from "@/components/ui/ScrollableTableContainer";
import { formatInt, formatNumber } from "@/lib/formatters";
import type { FeeTotals } from "@/lib/shared/buildings/player-work-order-history";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import type { ReactNode } from "react";

/** Ranked rental fees, per renter or per building; amounts in DEC. */
export default function TopEarnersTable({
  nameLabel,
  rows,
  priced,
}: {
  nameLabel: string;
  rows: (FeeTotals & { key: string; name: ReactNode })[];
  priced: boolean;
}) {
  if (rows.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No rental orders in this selection.
      </Typography>
    );
  }
  const dec = (value: number) =>
    priced ? formatNumber(value, { maximumFractionDigits: 2 }) : "—";
  return (
    <ScrollableTableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>#</TableCell>
            <TableCell>{nameLabel}</TableCell>
            <TableCell align="right">Orders</TableCell>
            <TableCell align="right">Earned (DEC)</TableCell>
            <TableCell align="right">Claimed</TableCell>
            <TableCell align="right">Unclaimed</TableCell>
            <TableCell align="right">Pending</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={row.key} hover>
              <TableCell>{i + 1}</TableCell>
              <TableCell>{row.name}</TableCell>
              <TableCell align="right">{formatInt(row.orders)}</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600 }}>
                {dec(row.earnedDec)}
                {priced && row.hasUnpriced && (
                  <Tooltip title="Also earned rent in items without a DEC price">
                    <span> +</span>
                  </Tooltip>
                )}
              </TableCell>
              <TableCell align="right">{dec(row.claimedDec)}</TableCell>
              <TableCell align="right">{dec(row.unclaimedDec)}</TableCell>
              <TableCell align="right">{dec(row.pendingDec)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ScrollableTableContainer>
  );
}
