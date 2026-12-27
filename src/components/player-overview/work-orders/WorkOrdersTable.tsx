"use client";

import {
  ResourceIconImage,
  resourceName,
} from "@/components/resource/ResourceLabel";
import ScrollableTableContainer from "@/components/ui/ScrollableTableContainer";
import { formatNumber } from "@/lib/formatters";
import type {
  PlayerWorkOrder,
  PlayerWorkOrderStatus,
} from "@/lib/shared/buildings/player-work-order-history";
import { formatPlotLabel } from "@/lib/shared/plotLabel";
import type { DeedComplete } from "@/types/deed";
import {
  Chip,
  Link as MuiLink,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useMemo, useState } from "react";
import { buildingLabel, formatDec } from "./format";

type Kind = "all" | "rental" | "own";

const STATUS: Record<
  PlayerWorkOrderStatus,
  {
    label: string;
    fee: string;
    color: "info" | "default" | "warning" | "success";
  }
> = {
  running: { label: "Active", fee: "Pending", color: "info" },
  queued: { label: "Queued", fee: "Not started", color: "default" },
  unclaimed: { label: "Finished", fee: "Unclaimed", color: "warning" },
  claimed: { label: "Claimed", fee: "Claimed", color: "success" },
};

const hasFee = (order: PlayerWorkOrder) =>
  !order.isOwn && order.feeQuantity > 0;

const COLUMNS = {
  date: { label: "Finished", value: (o) => Date.parse(o.endDate) },
  plot: { label: "Plot", value: (o) => o.plotId },
  building: {
    label: "Building",
    value: (o) => buildingLabel(o.buildingType, o.buildingLevel),
  },
  renter: { label: "Placed by", value: (o) => o.renter },
  resource: { label: "Resource", value: (o) => resourceName(o.symbol) },
  quantity: { label: "Produced", value: (o) => o.quantity, right: true },
  fee: {
    label: "Rental fee",
    value: (o) => (hasFee(o) ? o.feeDec : null),
    right: true,
  },
  status: { label: "Order", value: (o) => STATUS[o.status].label },
  feeStatus: {
    label: "Fee",
    value: (o) => (hasFee(o) ? STATUS[o.status].fee : null),
  },
} satisfies Record<
  string,
  {
    label: string;
    value: (order: PlayerWorkOrder) => string | number | null;
    right?: boolean;
  }
>;
type ColumnKey = keyof typeof COLUMNS;

/** Missing values last, whichever direction. */
function sortOrders(orders: PlayerWorkOrder[], key: ColumnKey, desc: boolean) {
  const { value } = COLUMNS[key];
  return [...orders].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === null || y === null) {
      return x === y ? b.id - a.id : x === null ? 1 : -1;
    }
    const diff =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y));
    return (desc ? -diff : diff) || b.id - a.id;
  });
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  });

interface Props {
  orders: PlayerWorkOrder[];
  deedByPlot: ReadonlyMap<number, DeedComplete>;
  /** Shows only this plot on the Deed page being navigated to. */
  onOpenDeed: (deed: DeedComplete) => void;
}

export default function WorkOrdersTable({
  orders,
  deedByPlot,
  onOpenDeed,
}: Props) {
  const [sort, setSort] = useState<{ key: ColumnKey; desc: boolean }>({
    key: "date",
    desc: true,
  });
  const [kind, setKind] = useState<Kind>("all");
  const [status, setStatus] = useState<PlayerWorkOrderStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    const filtered = orders.filter((order) => {
      if (kind !== "all" && order.isOwn !== (kind === "own")) return false;
      if (status !== "all" && order.status !== status) return false;
      if (!text) return true;
      const deed = deedByPlot.get(order.plotId);
      return [
        order.renter,
        String(order.plotId),
        deed ? formatPlotLabel(deed) : "",
        resourceName(order.symbol),
        order.symbol,
        buildingLabel(order.buildingType, order.buildingLevel),
      ].some((value) => value.toLowerCase().includes(text));
    });
    return sortOrders(filtered, sort.key, sort.desc);
  }, [orders, deedByPlot, kind, status, query, sort]);
  // Filters can leave fewer pages than the one being viewed.
  const shownPage = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / rowsPerPage) - 1)
  );

  return (
    <Stack gap={1.5}>
      <Stack direction="row" gap={1.5} flexWrap="wrap" alignItems="center">
        <TextField
          size="small"
          label="Search player, plot or resource"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          sx={{ width: { xs: "100%", sm: 280 } }}
        />
        <TextField
          select
          size="small"
          label="Order status"
          value={status}
          onChange={(e) =>
            setStatus(e.target.value as PlayerWorkOrderStatus | "all")
          }
          sx={{ width: 150 }}
        >
          <MenuItem value="all">All</MenuItem>
          {Object.entries(STATUS).map(([key, { label }]) => (
            <MenuItem key={key} value={key}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={kind}
          aria-label="Whose orders"
          onChange={(_, next: Kind | null) => next && setKind(next)}
        >
          <ToggleButton value="all" sx={{ textTransform: "none" }}>
            All orders
          </ToggleButton>
          <ToggleButton value="rental" sx={{ textTransform: "none" }}>
            Rentals
          </ToggleButton>
          <ToggleButton value="own" sx={{ textTransform: "none" }}>
            Own
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No work orders in this selection.
        </Typography>
      ) : (
        <>
          <ScrollableTableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {(Object.keys(COLUMNS) as ColumnKey[]).map((key) => {
                    const active = sort.key === key;
                    return (
                      <TableCell
                        key={key}
                        align={"right" in COLUMNS[key] ? "right" : "left"}
                        sortDirection={
                          active ? (sort.desc ? "desc" : "asc") : false
                        }
                      >
                        <TableSortLabel
                          active={active}
                          direction={active && !sort.desc ? "asc" : "desc"}
                          onClick={() =>
                            setSort({ key, desc: active ? !sort.desc : true })
                          }
                        >
                          {COLUMNS[key].label}
                        </TableSortLabel>
                      </TableCell>
                    );
                  })}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows
                  .slice(shownPage * rowsPerPage, (shownPage + 1) * rowsPerPage)
                  .map((order) => (
                    <OrderRow
                      key={order.id}
                      order={order}
                      deed={deedByPlot.get(order.plotId)}
                      onOpenDeed={onOpenDeed}
                    />
                  ))}
              </TableBody>
            </Table>
          </ScrollableTableContainer>
          <TablePagination
            component="div"
            count={rows.length}
            page={shownPage}
            onPageChange={(_, next) => setPage(next)}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[25, 50, 100]}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(Number(e.target.value));
              setPage(0);
            }}
          />
        </>
      )}
    </Stack>
  );
}

function OrderRow({
  order,
  deed,
  onOpenDeed,
}: {
  order: PlayerWorkOrder;
  deed: DeedComplete | undefined;
  onOpenDeed: Props["onOpenDeed"];
}) {
  const status = STATUS[order.status];
  const open = order.status === "running" || order.status === "queued";
  return (
    <TableRow hover sx={{ bgcolor: order.isOwn ? "action.hover" : undefined }}>
      <TableCell sx={{ whiteSpace: "nowrap" }}>
        {open && "due "}
        {formatDate(order.endDate)}
        <Typography variant="caption" color="text.secondary" display="block">
          placed {formatDate(order.createdDate)}
        </Typography>
      </TableCell>
      <TableCell sx={{ whiteSpace: "nowrap" }}>
        {deed ? (
          <MuiLink
            component={Link}
            href="/player-overview/deed"
            onClick={() => onOpenDeed(deed)}
          >
            {formatPlotLabel(deed)}
          </MuiLink>
        ) : null}
        <Typography variant="caption" color="text.secondary" display="block">
          #{order.plotId}
        </Typography>
      </TableCell>
      <TableCell sx={{ whiteSpace: "nowrap" }}>
        {buildingLabel(order.buildingType, order.buildingLevel)}
      </TableCell>
      <TableCell>
        <Stack direction="row" gap={1} alignItems="center">
          {order.renter}
          {order.isOwn && <Chip size="small" variant="outlined" label="Own" />}
        </Stack>
      </TableCell>
      <TableCell>
        <Stack direction="row" gap={1} alignItems="center">
          <ResourceIconImage symbol={order.symbol} />
          {resourceName(order.symbol)}
        </Stack>
      </TableCell>
      <TableCell align="right">{formatNumber(order.quantity)}</TableCell>
      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
        {hasFee(order) ? (
          <>
            {order.feeDec === null
              ? "No DEC price"
              : `≈ ${formatDec(order.feeDec)}`}
            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
            >
              {formatNumber(order.feeQuantity)} {resourceName(order.symbol)}
            </Typography>
          </>
        ) : (
          "—"
        )}
      </TableCell>
      <TableCell>
        <Chip size="small" label={status.label} color={status.color} />
      </TableCell>
      <TableCell>{hasFee(order) ? status.fee : "—"}</TableCell>
    </TableRow>
  );
}
