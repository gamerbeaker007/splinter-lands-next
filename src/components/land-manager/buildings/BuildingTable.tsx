"use client";

import { formatHours, formatInt, formatNumber } from "@/lib/formatters";
import {
  levelInfo,
  type WorkOrderCatalog,
} from "@/lib/shared/buildings/work-order-catalog";
import {
  hoursBetweenMs,
  isOrderFinished,
  MS_PER_HOUR,
} from "@/lib/shared/buildings/work-order-estimate";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import {
  getLandManagerProductionLink,
  getManageLinkPlot,
} from "@/lib/utils/deedUtil";
import {
  Add as AddIcon,
  FastForward as FastForwardIcon,
  MoreVert as MoreVertIcon,
  OpenInNew as OpenInNewIcon,
  Settings as SettingsIcon,
  Tune as TuneIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  Collapse,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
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
import { Fragment, type ReactNode, useState } from "react";
import type {
  BuildingRow,
  BuildingSort,
  BuildingSortKey,
} from "./buildingRows";
import { AffinityIcons, buildingOutputs, MakesIcons } from "./BuildingTraits";

export type BuildingAction =
  | "place"
  | "speedUp"
  | "speedUpConstruction"
  | "activateConstruction"
  | "settings";

interface Props {
  rows: BuildingRow[];
  catalog: WorkOrderCatalog;
  /** Queue times are relative to this (when the data was read). */
  nowMs: number;
  player: string | null;
  /** Owner column and "yours" chip, when other players' buildings can show. */
  showOwnership: boolean;
  /** "Ready in" column: the item search's estimate for the searched order. */
  showReady: boolean;
  /** Construction columns are only shown when at least one row needs them. */
  showConstruction: boolean;
  sort: BuildingSort | null;
  onSort: (sort: BuildingSort | null) => void;
  busy: boolean;
  onAction: (action: BuildingAction, row: BuildingRow) => void;
  /** The configure panel of an own building; rows without a deed have none. */
  renderConfigure: (row: BuildingRow) => ReactNode;
}

const orderIconSx = {
  width: 40,
  height: 40,
  objectFit: "contain",
  p: 0.5,
  border: 1,
  borderColor: "divider",
  borderRadius: 1,
  bgcolor: "background.default",
} as const;

const percent = (fraction: number) => `${Math.round(fraction * 1000) / 10}%`;

const foodDiscountLabel = (discount: number | null) =>
  discount === null
    ? "–"
    : discount < 0
      ? `${percent(-discount)} less`
      : discount > 0
        ? `${percent(discount)} more`
        : "0%";

const clockTime = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/**
 * Queue breakdown behind "Free in": SPL chains the orders (each starts when
 * the previous one ends), so the last end is when the building is free.
 */
function FreeInTooltip({ row, nowMs }: { row: BuildingRow; nowMs: number }) {
  const running = row.queue.filter((order) => !isOrderFinished(order, nowMs));
  return (
    <Stack spacing={0.25} sx={{ py: 0.25 }}>
      {running.map((order, index) => (
        <Typography key={order.id} variant="caption">
          {index + 1}. {order.player} · {order.item_symbol} · until{" "}
          {clockTime(Date.parse(order.end_date))} (
          {formatHours(hoursBetweenMs(nowMs, Date.parse(order.end_date)))})
        </Typography>
      ))}
      <Typography variant="caption" color="text.secondary">
        Counted from the last read at {clockTime(nowMs)}; Refresh to update.
      </Typography>
    </Stack>
  );
}

/** Whether another order fits in the queue (finished ones keep their spot). */
export function canPlaceOn(row: BuildingRow, catalog: WorkOrderCatalog) {
  const max =
    row.settings?.max_queue_size ??
    levelInfo(catalog[row.shorthand], row.level)?.maxQueueSize;
  return max !== undefined && row.queue.length < max;
}

/**
 * The one Buildings table, for every view: own buildings, running orders and
 * the item search. Owner-only actions (settings, configure) only show on the
 * player's own buildings.
 */
export default function BuildingTable({
  rows,
  catalog,
  nowMs,
  player,
  showOwnership,
  showReady,
  showConstruction,
  sort,
  onSort,
  busy,
  onAction,
  renderConfigure,
}: Props) {
  const [menu, setMenu] = useState<{
    anchorEl: HTMLElement;
    row: BuildingRow;
  } | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());
  const toggleConfigure = (plotId: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(plotId)) next.add(plotId);
      return next;
    });
  const closeMenu = () => setMenu(null);
  const act = (action: BuildingAction, row: BuildingRow) => {
    closeMenu();
    onAction(action, row);
  };
  const canPlaceWorkOrder = (row: BuildingRow) =>
    row.constructionState === null && canPlaceOn(row, catalog);
  const canSpeedUpConstruction = (row: BuildingRow) =>
    row.isOwn &&
    row.constructionState === "building" &&
    row.deed?.stakingDetail?.active_land_project_id != null;
  const placeDisabledReason = (row: BuildingRow) => {
    if (row.constructionState === "building") {
      return "Building is under construction. Place work orders after construction finishes.";
    }
    if (row.constructionState === "readyToFeed") {
      return "Construction is finished but not activated yet. Feed workers first.";
    }
    return null;
  };

  // Click once: sort (numbers high → low, text A → Z); again: flip; third: off.
  const header = (key: BuildingSortKey, label: string, tooltip?: string) => {
    const active = sort?.key === key;
    const firstDir =
      key === "name" || key === "owner" || key === "plot" ? "asc" : "desc";
    const next = (): BuildingSort | null => {
      if (!active) return { key, dir: firstDir };
      if (sort.dir === firstDir)
        return { key, dir: firstDir === "asc" ? "desc" : "asc" };
      return null;
    };
    const content = (
      <TableSortLabel
        active={active}
        direction={active ? sort.dir : firstDir}
        onClick={() => onSort(next())}
      >
        {label}
      </TableSortLabel>
    );
    return (
      <TableCell sortDirection={active ? sort.dir : false}>
        {tooltip ? <Tooltip title={tooltip}>{content}</Tooltip> : content}
      </TableCell>
    );
  };

  const columns =
    15 +
    (showOwnership ? 1 : 0) +
    (showReady ? 1 : 0) +
    (showConstruction ? 2 : 0);
  const menuRow = menu?.row;

  return (
    <>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell />
            {header("name", "Building")}
            {header("level", "Level")}
            <TableCell>
              <Tooltip title="What the building makes: its specialisation, or every recipe its level unlocks on its terrain">
                <span>Makes</span>
              </Tooltip>
            </TableCell>
            <TableCell>
              <Tooltip title="The plot's terrain determines the food used by work orders. Artifice Assembly also uses its affinity stone; Mill work orders use Grain.">
                <span>Affinity</span>
              </Tooltip>
            </TableCell>
            <TableCell>
              <Tooltip title="Food-cost reduction from the building's workers, including Rationing Lite when the base-PP limit applies. Unknown discounts are shown as – and estimated as 0%.">
                <span>Food discount</span>
              </Tooltip>
            </TableCell>
            {header("plot", "Plot")}
            {showOwnership && header("owner", "Owner")}
            {header("queue", "Work orders")}
            {header(
              "free",
              "Free in",
              "When the last order in the queue is done"
            )}
            {showConstruction && <TableCell>State</TableCell>}
            {showConstruction && <TableCell>Time to complete</TableCell>}
            {showReady &&
              header(
                "ready",
                "Ready in",
                "When SPL expects an order of the searched quantity to be done here"
              )}
            {header(
              "speed",
              "Speed",
              "PP per hour ÷ (1 − the level's work order discount): how fast it works an order. Higher is faster."
            )}
            {header(
              "pp",
              "PP/h",
              "The PP per hour the building works orders with (base PP after the level and foreman cap, plus boosts). Your buildings show their cap in the tooltip."
            )}
            <TableCell>Workers</TableCell>
            {header("rent", "Rent")}
            <TableCell>Items per order</TableCell>
            <TableCell>Max order time</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => {
            const max =
              row.settings?.max_queue_size ??
              levelInfo(catalog[row.shorthand], row.level)?.maxQueueSize;
            const freeHours =
              row.queueEndsAtMs === null
                ? null
                : hoursBetweenMs(nowMs, row.queueEndsAtMs);
            const s = row.settings;
            const level = levelInfo(catalog[row.shorthand], row.level);
            const maxWorkers =
              row.settings?.worker_slots ?? level?.workerSlots ?? null;
            const workers = row.deed?.stakingDetail?.worker_count ?? null;
            const overCap =
              row.basePp !== null &&
              row.basePpCap !== null &&
              row.basePp > row.basePpCap;
            const canConfigure = row.isOwn && row.deed !== null;
            const placeReason = placeDisabledReason(row);
            const canPlace = canPlaceWorkOrder(row);
            return (
              <Fragment key={row.plotId}>
                <TableRow
                  hover
                  sx={{ cursor: canConfigure ? "pointer" : undefined }}
                  onClick={(event) => {
                    if (!canConfigure) return;
                    if (
                      (event.target as HTMLElement).closest(
                        "button, a, input, [role=button]"
                      )
                    )
                      return;
                    toggleConfigure(row.plotId);
                  }}
                >
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    <Tooltip title="Building actions">
                      <span>
                        <IconButton
                          size="small"
                          aria-label={`Actions for ${row.name} ${row.plotId}`}
                          disabled={busy}
                          onClick={(event) =>
                            setMenu({ anchorEl: event.currentTarget, row })
                          }
                        >
                          <MoreVertIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    {canConfigure && (
                      <Tooltip title="Configure plot">
                        <IconButton
                          size="small"
                          color={
                            expanded.has(row.plotId) ? "primary" : "default"
                          }
                          aria-label={`Configure ${row.name} ${row.plotId}`}
                          onClick={() => toggleConfigure(row.plotId)}
                        >
                          <TuneIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      {row.image && (
                        <Box
                          component="img"
                          src={row.image}
                          alt=""
                          sx={{ width: 28, height: 28, objectFit: "contain" }}
                        />
                      )}
                      <Typography variant="body2">{row.name}</Typography>
                      {showOwnership && row.isOwn && (
                        <Chip size="small" label="yours" color="primary" />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell>{row.level}</TableCell>
                  <TableCell>
                    <MakesIcons symbols={buildingOutputs(catalog, row)} />
                  </TableCell>
                  <TableCell>
                    <AffinityIcons
                      deedType={row.biome}
                      shorthand={row.shorthand}
                    />
                  </TableCell>
                  <TableCell>{foodDiscountLabel(row.foodDiscount)}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {row.isOwn ? (
                      <MuiLink
                        component={Link}
                        href={getLandManagerProductionLink(
                          row.regionNumber,
                          row.tractNumber,
                          row.plotNumber
                        )}
                      >
                        {row.plotLabel}
                      </MuiLink>
                    ) : (
                      row.plotLabel
                    )}
                  </TableCell>
                  {showOwnership && <TableCell>{row.owner}</TableCell>}
                  <TableCell>
                    <Stack spacing={0.5} alignItems="flex-start">
                      <Stack
                        direction="row"
                        spacing={0.75}
                        alignItems="center"
                        flexWrap="nowrap"
                        sx={{ width: "100%", minWidth: 0 }}
                      >
                        {row.queue.map((order) => {
                          const finished = isOrderFinished(order, nowMs);
                          const running =
                            !finished && Date.parse(order.start_date) <= nowMs;
                          const mine = order.player === player;
                          const tooltip = (
                            <Stack spacing={0.25}>
                              <Typography variant="caption" component="div">
                                {order.item_symbol} ·{" "}
                                {formatHours(
                                  (Date.parse(order.end_date) -
                                    Date.parse(order.start_date)) /
                                    MS_PER_HOUR
                                )}{" "}
                                · {order.player}
                              </Typography>
                              <Typography variant="caption" component="div">
                                Order: {formatNumber(order.total_quantity)} ·
                                Receive: {formatNumber(order.player_quantity)} ·
                                Tax: {formatNumber(order.kingdom_tax_quantity)}
                              </Typography>
                            </Stack>
                          );
                          return (
                            <Tooltip key={order.id} title={tooltip}>
                              <Box
                                component="img"
                                src={resourceIconUrl(order.item_symbol)}
                                alt={order.item_symbol}
                                sx={{
                                  ...orderIconSx,
                                  borderColor: finished
                                    ? "success.main"
                                    : mine
                                      ? "primary.main"
                                      : "divider",
                                  opacity: finished || running ? 1 : 0.5,
                                }}
                              />
                            </Tooltip>
                          );
                        })}
                        {canPlace ? (
                          <Tooltip title="Add work order">
                            <IconButton
                              size="small"
                              aria-label={`Add work order on ${row.name} ${row.plotId}`}
                              disabled={busy}
                              onClick={() => onAction("place", row)}
                              sx={orderIconSx}
                            >
                              <AddIcon />
                            </IconButton>
                          </Tooltip>
                        ) : (
                          placeReason && (
                            <Tooltip title={placeReason}>
                              <span>
                                <IconButton
                                  size="small"
                                  aria-label={`Add work order on ${row.name} ${row.plotId}`}
                                  disabled
                                  sx={orderIconSx}
                                >
                                  <AddIcon />
                                </IconButton>
                              </span>
                            </Tooltip>
                          )
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {row.constructionState === null
                          ? row.queue.length
                          : "–"}
                        {row.constructionState === null && max
                          ? ` / ${max}`
                          : ""}
                      </Typography>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    {row.constructionState !== null ? (
                      "–"
                    ) : freeHours === null ? (
                      "idle"
                    ) : (
                      <Tooltip
                        title={<FreeInTooltip row={row} nowMs={nowMs} />}
                      >
                        <span>{formatHours(freeHours)}</span>
                      </Tooltip>
                    )}
                  </TableCell>
                  {showConstruction && (
                    <TableCell>
                      {row.constructionState === "building" ? (
                        "Under construction"
                      ) : row.constructionState === "readyToFeed" ? (
                        <Tooltip
                          title={
                            row.deed?.stakingDetail?.active_land_project_id ==
                            null
                              ? "The construction project is unavailable."
                              : "Feed workers to activate this building."
                          }
                        >
                          <span>
                            <Button
                              size="small"
                              aria-label={`Activate ${row.name} ${row.plotId}`}
                              disabled={
                                busy ||
                                !row.isOwn ||
                                row.deed?.stakingDetail
                                  ?.active_land_project_id == null
                              }
                              onClick={(event) => {
                                event.stopPropagation();
                                onAction("activateConstruction", row);
                              }}
                            >
                              Activate
                            </Button>
                          </span>
                        </Tooltip>
                      ) : (
                        "Active"
                      )}
                    </TableCell>
                  )}
                  {showConstruction && (
                    <TableCell>
                      {row.constructionState === "building" &&
                      row.constructionEndsAtMs !== null
                        ? formatHours(
                            hoursBetweenMs(nowMs, row.constructionEndsAtMs)
                          )
                        : row.constructionState === "building"
                          ? "Unavailable"
                          : row.constructionState === "readyToFeed"
                            ? "done"
                            : "–"}
                    </TableCell>
                  )}
                  {showReady && (
                    <TableCell>
                      {row.orderReadyMs === null
                        ? "–"
                        : formatHours((row.orderReadyMs - nowMs) / MS_PER_HOUR)}
                    </TableCell>
                  )}
                  <TableCell>{formatInt(row.speed)}</TableCell>
                  <TableCell>
                    <Tooltip
                      title={
                        row.basePp === null
                          ? ""
                          : `Base PP ${formatInt(row.basePp)} / cap ${formatInt(row.basePpCap ?? 0)} (level ${formatInt(level?.basePpCap ?? 0)}, foreman ${formatInt(row.foremanCap ?? 0)})${overCap ? ": base PP above the cap is not used" : ""}`
                      }
                    >
                      <Typography
                        variant="body2"
                        color={overCap ? "warning.main" : undefined}
                      >
                        {formatInt(row.ppPerHour)}
                        {overCap && " ⚠"}
                      </Typography>
                    </Tooltip>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    <Stack spacing={0.1}>
                      <Typography
                        variant="caption"
                        color={overCap ? "warning.main" : "text.primary"}
                      >
                        {row.basePp === null || row.basePpCap === null
                          ? "–"
                          : `${formatInt(row.basePp)} / ${formatInt(row.basePpCap)} PP`}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {workers === null ? "–" : formatInt(workers)}
                        {maxWorkers === null
                          ? ""
                          : ` / ${formatInt(maxWorkers)}`}
                      </Typography>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    {!s
                      ? "–"
                      : row.isOwn
                        ? s.is_rentable
                          ? `${percent(s.rent_percent)} (rentable)`
                          : "Not rentable"
                        : percent(s.rent_percent)}
                  </TableCell>
                  <TableCell>
                    {s
                      ? `${formatInt(s.min_items_in_work_order)}–${formatInt(s.max_items_in_work_order)}`
                      : "–"}
                  </TableCell>
                  <TableCell>
                    {s ? `${formatInt(s.max_work_order_hours)} h` : "–"}
                  </TableCell>
                </TableRow>
                {canConfigure && (
                  <TableRow>
                    <TableCell colSpan={columns} sx={{ py: 0, border: 0 }}>
                      <Collapse in={expanded.has(row.plotId)} unmountOnExit>
                        {renderConfigure(row)}
                      </Collapse>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
      <Menu
        anchorEl={menu?.anchorEl ?? null}
        open={Boolean(menu)}
        onClose={closeMenu}
      >
        {menuRow && (
          <MenuItem
            component="a"
            href={getManageLinkPlot(menuRow.regionNumber, menuRow.plotId)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={closeMenu}
          >
            <ListItemIcon>
              <OpenInNewIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Open in Splinterlands</ListItemText>
          </MenuItem>
        )}
        {menuRow && (
          <MenuItem
            disabled={busy || !canPlaceWorkOrder(menuRow)}
            onClick={() => act("place", menuRow)}
          >
            <ListItemIcon>
              <AddIcon fontSize="small" color="primary" />
            </ListItemIcon>
            <ListItemText>
              Place work order
              {placeDisabledReason(menuRow)
                ? ` (${placeDisabledReason(menuRow)})`
                : ""}
            </ListItemText>
          </MenuItem>
        )}
        {menuRow && (
          <MenuItem
            disabled={busy || menuRow.ownOpenOrders.length === 0}
            onClick={() => act("speedUp", menuRow)}
          >
            <ListItemIcon>
              <FastForwardIcon fontSize="small" color="secondary" />
            </ListItemIcon>
            <ListItemText>
              Speed up work order
              {menuRow.ownOpenOrders.length === 0 && " (none of yours open)"}
            </ListItemText>
          </MenuItem>
        )}
        {menuRow && (
          <MenuItem
            disabled={busy || !canSpeedUpConstruction(menuRow)}
            onClick={() => act("speedUpConstruction", menuRow)}
          >
            <ListItemIcon>
              <FastForwardIcon fontSize="small" color="secondary" />
            </ListItemIcon>
            <ListItemText>
              Speed up construction
              {menuRow.constructionState !== "building"
                ? " (not under construction)"
                : !menuRow.isOwn
                  ? " (your buildings only)"
                  : menuRow.deed?.stakingDetail?.active_land_project_id == null
                    ? " (project unavailable)"
                    : ""}
            </ListItemText>
          </MenuItem>
        )}
        {menuRow?.isOwn && menuRow.constructionState === null && (
          <MenuItem disabled={busy} onClick={() => act("settings", menuRow)}>
            <ListItemIcon>
              <SettingsIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Change settings</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
