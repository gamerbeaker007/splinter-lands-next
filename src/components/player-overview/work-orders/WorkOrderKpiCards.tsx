"use client";

import { formatInt } from "@/lib/formatters";
import type {
  CurrentOrderStatus,
  RentalTotals,
} from "@/lib/shared/buildings/player-work-order-history";
import { Box, Card, CardContent, Stack, Typography } from "@mui/material";
import { formatDec } from "./format";

interface Props {
  buildings: number;
  underConstruction: number;
  listed: number;
  /** Finished buildings whose settings and queue couldn't be read. */
  unread: number;
  current: CurrentOrderStatus;
  totals: RentalTotals;
  rangeLabel: string;
  /** False while there are no prices: DEC amounts are unknown, not 0. */
  priced: boolean;
}

export default function WorkOrderKpiCards({
  buildings,
  underConstruction,
  listed,
  unread,
  current,
  totals,
  rangeLabel,
  priced,
}: Props) {
  const dec = (value: number) => (priced ? `≈ ${formatDec(value)}` : "—");
  const now = unread > 0 ? `Now · ${unread} not read` : "Now";
  const cards: {
    label: string;
    value: string;
    /** More figures under the main one. */
    lines?: [label: string, value: string][];
    note: string;
  }[] = [
    {
      label: "Buildings",
      value: formatInt(buildings),
      note:
        underConstruction > 0
          ? `Now · ${underConstruction} under construction`
          : "Now",
    },
    { label: "Listed for rent", value: formatInt(listed), note: now },
    {
      label: "Work orders",
      value: `${formatInt(current.running)} active · ${formatInt(current.queued)} queued`,
      note: `${now} · own orders included`,
    },
    {
      label: "Claimed fees",
      value: dec(totals.claimedDec),
      note: rangeLabel,
    },
    {
      label: "Pending fees",
      value: dec(current.pendingDec),
      note: `${now} · active rental orders`,
    },
    {
      label: "Orders",
      value: `${formatInt(totals.allOrders)} total`,
      lines: [
        ["Rental orders", formatInt(totals.orders)],
        ["Unique renters", formatInt(totals.renters)],
      ],
      note: `${rangeLabel} · active and queued included`,
    },
    {
      label: "Unclaimed orders",
      value: formatInt(current.unclaimedOrders),
      note: `${now} · fees ${dec(current.unclaimedDec)}`,
    },
  ];
  return (
    <Box
      sx={{
        display: "grid",
        gap: 1.5,
        gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
      }}
    >
      {cards.map((card) => (
        <Card key={card.label} variant="outlined" sx={{ borderRadius: 3 }}>
          <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
            <Typography variant="body2" color="text.secondary">
              {card.label}
            </Typography>
            <Typography variant="h6" fontWeight={600}>
              {card.value}
            </Typography>
            {card.lines?.map(([label, value]) => (
              <Stack
                key={label}
                direction="row"
                justifyContent="space-between"
                gap={1}
              >
                <Typography variant="body2" color="text.secondary">
                  {label}
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {value}
                </Typography>
              </Stack>
            ))}
            <Typography variant="caption" color="text.secondary">
              {card.note}
            </Typography>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
