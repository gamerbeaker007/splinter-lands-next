"use client";

import ScrollableTableContainer from "@/components/ui/ScrollableTableContainer";
import { formatHours, formatNumber } from "@/lib/formatters";
import type { WorkOrderCatalog } from "@/lib/shared/buildings/work-order-catalog";
import {
  hoursBetweenMs,
  isOrderFinished,
  orderDurationHours,
} from "@/lib/shared/buildings/work-order-estimate";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { getLandManagerProductionLink } from "@/lib/utils/deedUtil";
import { MoreVert as MoreVertIcon } from "@mui/icons-material";
import {
  Box,
  Chip,
  IconButton,
  Link as MuiLink,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  sortMyQueueOrders,
  type MyQueueOrderRow,
  type MyQueueSort,
  type MyQueueSortKey,
} from "./buildingRows";
import BuildingActionsMenu, {
  type BuildingMenuTarget,
  type OnBuildingAction,
} from "./BuildingActionsMenu";

const columns: {
  key: MyQueueSortKey;
  label: string;
  align?: "left" | "right";
}[] = [
  { key: "item", label: "Item" },
  { key: "duration", label: "Processing duration" },
  { key: "left", label: "Time left" },
  { key: "ordered", label: "Ordered quantity", align: "right" },
  { key: "received", label: "Received quantity", align: "right" },
  { key: "payable", label: "Taxes / rent payable" },
  { key: "building", label: "Assigned building" },
];

/** The player's own work orders, one row each, with the building's actions. */
export default function MyQueueTable({
  orders,
  catalog,
  nowMs,
  onAction,
}: {
  orders: MyQueueOrderRow[];
  catalog: WorkOrderCatalog;
  /** Times are relative to this (when the data was read). */
  nowMs: number;
  onAction: OnBuildingAction;
}) {
  const [sort, setSort] = useState<MyQueueSort>({ key: "item", dir: "asc" });
  const [menu, setMenu] = useState<BuildingMenuTarget | null>(null);
  const sortedOrders = useMemo(
    () => sortMyQueueOrders(orders, sort),
    [orders, sort]
  );
  const sortBy = (key: MyQueueSortKey) =>
    setSort((current) => ({
      key,
      dir:
        current.key === key
          ? current.dir === "asc"
            ? "desc"
            : "asc"
          : key === "item" || key === "building" || key === "left"
            ? "asc"
            : "desc",
    }));

  return (
    <ScrollableTableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell />
            {columns.map(({ key, label, align }) => (
              <TableCell
                key={key}
                align={align}
                sortDirection={sort.key === key ? sort.dir : false}
              >
                <TableSortLabel
                  active={sort.key === key}
                  direction={sort.key === key ? sort.dir : "asc"}
                  onClick={() => sortBy(key)}
                >
                  {label}
                </TableSortLabel>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {sortedOrders.map(({ building, order }) => {
            const charges = [
              { label: "Tax", amount: order.kingdom_tax_quantity },
              { label: "Transport", amount: order.transport_fee_quantity },
              { label: "Rent", amount: order.rental_fee_quantity },
            ].filter(({ amount }) => amount > 0);

            return (
              <TableRow key={`${building.plotId}:${order.id}`} hover>
                <TableCell>
                  <Tooltip title="Building actions">
                    <span>
                      <IconButton
                        size="small"
                        aria-label={`Actions for ${order.item_symbol} on ${building.name} ${building.plotId}`}
                        onClick={(event) =>
                          setMenu({
                            anchorEl: event.currentTarget,
                            row: building,
                            orderId: order.id,
                          })
                        }
                      >
                        <MoreVertIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </TableCell>
                <TableCell>
                  <Stack direction="row" gap={0.75} alignItems="center">
                    <Box
                      component="img"
                      src={resourceIconUrl(order.item_symbol)}
                      alt=""
                      sx={{ width: 22, height: 22, objectFit: "contain" }}
                    />
                    <Typography variant="body2">{order.item_symbol}</Typography>
                  </Stack>
                </TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  {formatHours(orderDurationHours(order))}
                </TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  {isOrderFinished(order, nowMs) ? (
                    <Chip size="small" color="success" label="Finished" />
                  ) : (
                    formatHours(
                      hoursBetweenMs(nowMs, Date.parse(order.end_date))
                    )
                  )}
                </TableCell>
                <TableCell align="right">
                  {formatNumber(order.total_quantity)}
                </TableCell>
                <TableCell align="right">
                  {formatNumber(order.player_quantity)}
                </TableCell>
                <TableCell>
                  {charges.length === 0
                    ? "—"
                    : charges
                        .map(
                          ({ label, amount }) =>
                            `${label} ${formatNumber(amount)} ${order.item_symbol}`
                        )
                        .join(" · ")}
                </TableCell>
                <TableCell>
                  <AssignedBuildingCell building={building} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <BuildingActionsMenu
        menu={menu}
        catalog={catalog}
        onAction={onAction}
        onClose={() => setMenu(null)}
      />
    </ScrollableTableContainer>
  );
}

function AssignedBuildingCell({
  building,
}: {
  building: MyQueueOrderRow["building"];
}) {
  const productionUrl = getLandManagerProductionLink(
    building.regionNumber,
    building.tractNumber,
    building.plotNumber
  );

  return (
    <Stack direction="row" gap={1} alignItems="center">
      <Box
        component="img"
        src={building.image ?? resourceIconUrl("BUILDING")}
        alt=""
        sx={{ width: 32, height: 32, objectFit: "contain", flexShrink: 0 }}
      />
      <Box minWidth={0}>
        {building.isOwn ? (
          <MuiLink component={Link} href={productionUrl} noWrap>
            {building.name}
          </MuiLink>
        ) : (
          <Typography variant="body2" noWrap>
            {building.name}
          </Typography>
        )}
        <Typography
          variant="caption"
          color="text.secondary"
          display="block"
          noWrap
        >
          {building.plotLabel}
        </Typography>
      </Box>
    </Stack>
  );
}
