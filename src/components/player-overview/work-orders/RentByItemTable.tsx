"use client";

import { ResourceLabel } from "@/components/resource/ResourceLabel";
import ScrollableTableContainer from "@/components/ui/ScrollableTableContainer";
import { formatInt, formatNumber } from "@/lib/formatters";
import type { ItemRent } from "@/lib/shared/buildings/player-work-order-history";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";

/** The rent as it was paid: per item, with its estimated DEC value. */
export default function RentByItemTable({
  items,
  priced,
}: {
  items: ItemRent[];
  priced: boolean;
}) {
  if (items.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No rent earned in this selection.
      </Typography>
    );
  }
  const dec = (value: number | null) =>
    !priced
      ? "—"
      : value === null
        ? "No DEC price"
        : formatNumber(value, { maximumFractionDigits: 2 });
  return (
    <ScrollableTableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Item</TableCell>
            <TableCell align="right">Orders</TableCell>
            <TableCell align="right">Quantity</TableCell>
            <TableCell align="right">Earned (est. DEC)</TableCell>
            <TableCell align="right">Claimed (est. DEC)</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((row) => (
            <TableRow key={row.symbol} hover>
              <TableCell>
                <ResourceLabel symbol={row.symbol} />
              </TableCell>
              <TableCell align="right">{formatInt(row.orders)}</TableCell>
              <TableCell align="right" sx={{ fontWeight: 600 }}>
                {formatNumber(row.quantity)}
              </TableCell>
              <TableCell align="right">{dec(row.earnedDec)}</TableCell>
              <TableCell align="right">{dec(row.claimedDec)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ScrollableTableContainer>
  );
}
