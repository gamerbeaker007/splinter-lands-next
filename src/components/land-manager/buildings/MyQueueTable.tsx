"use client";

import ScrollableTableContainer from "@/components/ui/ScrollableTableContainer";
import { formatHours, formatNumber } from "@/lib/formatters";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import {
  getLandManagerProductionLink,
  getManageLinkPlot,
} from "@/lib/utils/deedUtil";
import {
  MoreVert as MoreVertIcon,
  OpenInNew as OpenInNewIcon,
} from "@mui/icons-material";
import {
  Box,
  IconButton,
  Link as MuiLink,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useMemo, useState, type MouseEvent } from "react";
import {
  sortMyQueueOrders,
  type MyQueueOrderRow,
  type MyQueueSort,
  type MyQueueSortKey,
  type BuildingRow,
} from "./buildingRows";

const duration = ({ order }: MyQueueOrderRow) =>
  formatHours(
    (Date.parse(order.end_date) - Date.parse(order.start_date)) / 3_600_000
  );

const columns: {
  key: MyQueueSortKey;
  label: string;
  align?: "left" | "right";
}[] = [
  { key: "item", label: "Item" },
  { key: "duration", label: "Processing duration" },
  { key: "ordered", label: "Ordered quantity", align: "right" },
  { key: "received", label: "Received quantity", align: "right" },
  { key: "payable", label: "Taxes / rent payable" },
  { key: "building", label: "Assigned building" },
];

export default function MyQueueTable({
  orders,
}: {
  orders: MyQueueOrderRow[];
}) {
  const [sort, setSort] = useState<MyQueueSort>({ key: "item", dir: "asc" });
  const [buildingMenu, setBuildingMenu] = useState<{
    anchorEl: HTMLElement;
    building: BuildingRow;
  } | null>(null);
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
          : key === "item" || key === "building"
            ? "asc"
            : "desc",
    }));

  return (
    <ScrollableTableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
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
                  {duration({ building, order })}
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
                  <AssignedBuildingCell
                    building={building}
                    onOpenMenu={(event) =>
                      setBuildingMenu({
                        anchorEl: event.currentTarget,
                        building,
                      })
                    }
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Menu
        anchorEl={buildingMenu?.anchorEl ?? null}
        open={Boolean(buildingMenu)}
        onClose={() => setBuildingMenu(null)}
      >
        {buildingMenu && (
          <MenuItem
            component="a"
            href={getManageLinkPlot(
              buildingMenu.building.regionNumber,
              buildingMenu.building.plotId
            )}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setBuildingMenu(null)}
          >
            <ListItemIcon>
              <OpenInNewIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Open in Splinterlands</ListItemText>
          </MenuItem>
        )}
        {buildingMenu?.building.isOwn && (
          <MenuItem
            component={Link}
            href={getLandManagerProductionLink(
              buildingMenu.building.regionNumber,
              buildingMenu.building.tractNumber,
              buildingMenu.building.plotNumber
            )}
            onClick={() => setBuildingMenu(null)}
          >
            <ListItemIcon>
              <OpenInNewIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Open production page</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </ScrollableTableContainer>
  );
}

function AssignedBuildingCell({
  building,
  onOpenMenu,
}: {
  building: MyQueueOrderRow["building"];
  onOpenMenu: (event: MouseEvent<HTMLElement>) => void;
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
        <Stack direction="row" gap={0.25} alignItems="center">
          {building.isOwn ? (
            <MuiLink component={Link} href={productionUrl} noWrap>
              {building.name}
            </MuiLink>
          ) : (
            <Typography variant="body2" noWrap>
              {building.name}
            </Typography>
          )}
          <IconButton
            size="small"
            aria-label={`Open links for ${building.name}`}
            onClick={onOpenMenu}
          >
            <MoreVertIcon fontSize="small" />
          </IconButton>
        </Stack>
        <Typography variant="caption" color="text.secondary" noWrap>
          {building.plotLabel}
        </Typography>
      </Box>
    </Stack>
  );
}
