"use client";

import { resourceName } from "@/components/resource/ResourceLabel";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  getWorkOrderClaims,
  getWorkOrderHistory,
} from "@/lib/frontend/land-buildings-data";
import { formatHours, formatInt, formatNumber } from "@/lib/formatters";
import {
  buildingDefinitions,
  buildingImageSrc,
} from "@/lib/shared/buildings/building-data";
import {
  isUnreadOrder,
  type WorkOrderSeenMark,
  workOrderShares,
  workOrderTax,
  isInstantWorkOrder,
  workOrderTimes,
} from "@/lib/shared/buildings/work-order-history";
import {
  findRegionOption,
  regionOptionLabel,
  type RegionOption,
} from "@/lib/shared/regions/regionOptions";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import type { SplWorkOrderHistoryEntry } from "@/types/spl/buildingWorkOrders";
import {
  KeyboardArrowDown as ExpandIcon,
  KeyboardArrowUp as CollapseIcon,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { Fragment, useEffect, useRef, useState } from "react";

/**
 * Orders per history read. The cost is one SPL call per page whatever its
 * size, so a page is a screenful rather than a handful.
 */
const PAGE_SIZE = 25;
const definitionByShorthand = new Map<
  string,
  (typeof buildingDefinitions)[number]
>(buildingDefinitions.map((definition) => [definition.shorthand, definition]));

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  });

/** Hours, or nothing when under a minute (not worth a line). */
const span = (hours: number) => (hours >= 1 / 60 ? formatHours(hours) : null);

interface Props {
  player: string;
  regions: RegionOption[];
  /** Orders claimed after this mark are marked new; null: all of them. */
  newSince: WorkOrderSeenMark | null;
  /** The first page is read live (Refresh); the parent remounts for that. */
  fresh: boolean;
}

/**
 * The player's claimed work orders (SPL `wo/history`), last claimed first,
 * as one list that reads the next page when its end scrolls into view: one
 * read at a time, however fast the scroll. Who claimed an order (a tx
 * lookup) is only read when its details are opened.
 */
export default function WorkOrderHistory({
  player,
  regions,
  newSince,
  fresh,
}: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const first = useAsyncData(
    `wo-history|${player}`,
    () => getWorkOrderHistory({ limit: PAGE_SIZE, offset: 0 }, fresh),
    { errorMessage: "Failed to load the work order history" }
  );
  const [more, setMore] = useState<SplWorkOrderHistoryEntry[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const firstOrders = first.data?.orders ?? [];
  // New claims shift the offsets while scrolling: an order may come twice.
  const seenIds = new Set<number>();
  const orders = [...firstOrders, ...more].filter((order) => {
    if (seenIds.has(order.work_order_id)) return false;
    seenIds.add(order.work_order_id);
    return true;
  });
  const count = total ?? first.data?.total_count ?? 0;
  const read = firstOrders.length + more.length;
  const hasMore = !!first.data && read < count && !moreError;

  const loadMore = async () => {
    if (inFlight.current || !hasMore) return;
    inFlight.current = true;
    setLoadingMore(true);
    try {
      const page = await getWorkOrderHistory({
        limit: PAGE_SIZE,
        offset: read,
      });
      setMore((current) => [...current, ...page.orders]);
      // An empty page ends the list even if the count said otherwise.
      setTotal(page.orders.length > 0 ? page.total_count : read);
    } catch {
      setMoreError("Failed to load more work orders");
    } finally {
      inFlight.current = false;
      setLoadingMore(false);
    }
  };

  // The end of the list in view → the next page. Re-observed after each
  // page, so a list shorter than the screen keeps filling up.
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore || loadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: "200px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  });

  if (first.error) return <Alert severity="error">{first.error}</Alert>;
  if (!first.data) return <CircularProgress />;
  if (orders.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No claimed work orders yet.
      </Typography>
    );
  }

  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell />
            <TableCell>Claimed</TableCell>
            <TableCell>Order</TableCell>
            <TableCell>Building</TableCell>
            <TableCell>Delivered to</TableCell>
            <TableCell align="right">You received</TableCell>
            <TableCell>Duration</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {orders.map((order) => (
            <HistoryRow
              key={order.work_order_id}
              order={order}
              player={player}
              regions={regions}
              isNew={isUnreadOrder(order, newSince)}
              open={open === order.work_order_id}
              onToggle={() =>
                setOpen(
                  open === order.work_order_id ? null : order.work_order_id
                )
              }
            />
          ))}
        </TableBody>
      </Table>
      <Stack
        ref={sentinel}
        direction="row"
        spacing={1}
        alignItems="center"
        justifyContent="center"
        sx={{ py: 1.5 }}
      >
        {loadingMore ? (
          <CircularProgress size={20} />
        ) : moreError ? (
          <>
            <Typography variant="body2" color="error">
              {moreError}
            </Typography>
            <Button size="small" onClick={() => setMoreError(null)}>
              Retry
            </Button>
          </>
        ) : (
          <Typography variant="caption" color="text.secondary">
            {hasMore
              ? `${orders.length} of ${count}`
              : `All ${orders.length} claimed work orders`}
          </Typography>
        )}
      </Stack>
    </Box>
  );
}

function HistoryRow({
  order,
  player,
  regions,
  isNew,
  open,
  onToggle,
}: {
  order: SplWorkOrderHistoryEntry;
  player: string;
  regions: RegionOption[];
  isNew: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const definition = definitionByShorthand.get(order.building_type);
  const times = workOrderTimes(order);
  const tax = workOrderTax(order);
  const region =
    order.item_type === "PB" || !order.destination_region_uid
      ? null
      : findRegionOption(regions, order.destination_region_uid);
  const fees = [
    tax > 0 && `Tax ${formatNumber(tax)}`,
    order.transport_fee_quantity > 0 &&
      `Transport ${formatNumber(order.transport_fee_quantity)}`,
    order.rental_fee_quantity > 0 &&
      `Rent ${formatNumber(order.rental_fee_quantity)}`,
  ].filter(Boolean);
  const queued = span(times.queuedHours);

  return (
    <Fragment>
      <TableRow
        hover
        onClick={onToggle}
        sx={{
          cursor: "pointer",
          "& > td": { borderBottom: open ? "unset" : undefined },
          bgcolor: isNew ? "action.selected" : undefined,
        }}
      >
        <TableCell padding="checkbox">
          <IconButton
            size="small"
            aria-label={open ? "Hide details" : "Show details"}
          >
            {open ? <CollapseIcon /> : <ExpandIcon />}
          </IconButton>
        </TableCell>
        <TableCell sx={{ whiteSpace: "nowrap" }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="body2">
              {formatDate(order.work_order_claim_date)}
            </Typography>
            {isNew && <Chip label="New" color="error" size="small" />}
          </Stack>
        </TableCell>
        <TableCell>
          <Stack direction="row" spacing={1} alignItems="center">
            <Box
              component="img"
              src={resourceIconUrl(order.item_symbol)}
              alt=""
              aria-hidden="true"
              sx={{ width: 22, height: 22, objectFit: "contain" }}
            />
            <Box minWidth={0}>
              <Typography variant="body2">
                {formatNumber(order.total_quantity)}{" "}
                {resourceName(order.item_symbol)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                #{order.work_order_id}
              </Typography>
            </Box>
          </Stack>
        </TableCell>
        <TableCell>
          <Stack direction="row" spacing={1} alignItems="center">
            {definition && (
              <Box
                component="img"
                src={buildingImageSrc(definition.image)}
                alt=""
                aria-hidden="true"
                sx={{ width: 28, height: 28, objectFit: "contain" }}
              />
            )}
            <Box minWidth={0}>
              <Typography variant="body2">
                {definition?.name ?? order.building_type} L
                {order.building_level}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                plot {order.plot_id} ·{" "}
                {order.building_owner === player
                  ? "yours"
                  : order.building_owner}
              </Typography>
            </Box>
          </Stack>
        </TableCell>
        <TableCell>
          <Typography variant="body2">
            {order.item_type === "PB"
              ? "Your balance"
              : region
                ? regionOptionLabel(region)
                : (order.destination_region_uid ?? "—")}
          </Typography>
        </TableCell>
        <TableCell align="right">
          <Typography variant="body2" fontWeight={600}>
            {formatNumber(order.player_quantity)}
          </Typography>
          {fees.length > 0 && (
            <Typography variant="caption" color="text.secondary" noWrap>
              {fees.join(" · ")}
            </Typography>
          )}
        </TableCell>
        <TableCell sx={{ whiteSpace: "nowrap" }}>
          <Typography variant="body2">
            {formatHours(times.workHours)}
          </Typography>
          {(queued || order.time_crystals_used > 0) && (
            <Typography variant="caption" color="text.secondary">
              {[
                queued && `queued ${queued}`,
                order.time_crystals_used > 0 &&
                  `${formatInt(order.time_crystals_used)} TC`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Typography>
          )}
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell colSpan={7} sx={{ py: 0 }}>
          <Collapse in={open} unmountOnExit>
            <HistoryDetails order={order} player={player} />
          </Collapse>
        </TableCell>
      </TableRow>
    </Fragment>
  );
}

/**
 * Who claimed the order (a chip: blue you, orange another player) above the
 * output's split, the order's timeline and its times. The claimer
 * is the claiming tx's signer: one lookup, made when the details open
 * (a settled tx is looked up once per tab).
 */
function HistoryDetails({
  order,
  player,
}: {
  order: SplWorkOrderHistoryEntry;
  player: string;
}) {
  const claims = useAsyncData(
    `wo-claim|${order.claim_trx_id}`,
    () => getWorkOrderClaims([order.claim_trx_id]),
    { errorMessage: "Could not look up who claimed" }
  );
  const claim = claims.data?.[order.claim_trx_id];

  const times = workOrderTimes(order);
  const timeline: [string, string][] = [
    ["Placed", formatDate(order.work_order_created_date)],
    ["Started", formatDate(order.work_order_start_date)],
    ["Finished", formatDate(order.work_order_end_date)],
    ["Claimed", formatDate(order.work_order_claim_date)],
  ];
  const facts: [string, string][] = [
    ["Queued", span(times.queuedHours) ?? "—"],
    ["Worked", formatHours(times.workHours)],
    ["Waited for claim", span(times.unclaimedHours) ?? "—"],
    ...(order.time_crystals_used > 0
      ? ([
          [
            "Time Crystals",
            `${formatInt(order.time_crystals_used)} (${formatInt(order.time_crystal_pp_spent)} PP${span(times.savedHours) ? `, saved ${span(times.savedHours)}` : ""})`,
          ],
        ] as [string, string][])
      : []),
    ["PP spent", formatInt(order.total_pp_spent)],
  ];
  return (
    <Stack spacing={1.5} sx={{ py: 1.5, pl: 6 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Typography variant="body2" color="text.secondary">
          Claimed by
        </Typography>
        {claim ? (
          <>
            <Chip
              size="small"
              label={claim.claimer === player ? "You" : claim.claimer}
              color={claim.claimer === player ? "info" : "warning"}
            />
            {isInstantWorkOrder(order) && (
              <Typography variant="caption" color="text.secondary">
                instantly, on placing (Time Crystals)
              </Typography>
            )}
          </>
        ) : claims.loading ? (
          <CircularProgress size={16} />
        ) : (
          <Typography variant="body2" color="text.secondary">
            {claims.error ?? "—"}
          </Typography>
        )}
      </Stack>
      <Stack direction={{ xs: "column", md: "row" }} gap={4}>
        <DetailList
          title={`Output: ${formatNumber(order.total_quantity)} ${resourceName(order.item_symbol)}`}
          lines={workOrderShares(order).map((share) => [
            share.label,
            formatNumber(share.quantity),
          ])}
        />
        <DetailList title="Timeline" lines={timeline} />
        <DetailList title="Time" lines={facts} />
      </Stack>
    </Stack>
  );
}

function DetailList({
  title,
  lines,
}: {
  title: string;
  lines: [string, string][];
}) {
  return (
    <Box>
      <Typography variant="caption" fontWeight={600}>
        {title}
      </Typography>
      <Box
        component="dl"
        sx={{
          display: "grid",
          gridTemplateColumns: "auto auto",
          columnGap: 2,
          m: 0,
          "& dd": { m: 0, textAlign: "right" },
        }}
      >
        {lines.map(([label, value]) => (
          <Fragment key={label}>
            <Typography component="dt" variant="body2" color="text.secondary">
              {label}
            </Typography>
            <Typography component="dd" variant="body2">
              {value}
            </Typography>
          </Fragment>
        ))}
      </Box>
    </Box>
  );
}
