"use client";

import { renderResourceChip } from "@/components/ui/resource/Resource";
import { Resource } from "@/constants/resource/resource";
import { ProductionActionKind } from "@/hooks/useProductionPlotActions";
import { formatInt, formatNumber } from "@/lib/formatters";
import { getElementIconUrl } from "@/lib/frontend/utils/icons";
import { titleIconMap, totemIconMap } from "@/lib/shared/statics";
import { land_runi_power_core_icon_url } from "@/lib/shared/statics_icon_urls";
import { TAX_ESTIMATE_NOTE } from "@/lib/shared/taxProduction";
import { BiomeModifiers } from "@/lib/utils/cardUtil";
import {
  getDeedGeographyImg,
  getDeedRarityIcon,
  getManageLinkPlot,
  getPlotStatusIcon,
} from "@/lib/utils/deedUtil";
import { AffinityIcons } from "@/components/land-manager/buildings/BuildingTraits";
import {
  titleModifiers,
  TitleTier,
  totemModifiers,
  TotemTier,
} from "@/types/planner/primitives";
import {
  ArrowDownward as ArrowDownwardIcon,
  Build as BuildIcon,
  DeleteSweep as DeleteSweepIcon,
  MoreVert as MoreVertIcon,
  OpenInNew as OpenInNewIcon,
  PersonRemove as PersonRemoveIcon,
  PowerOff as PowerOffIcon,
  PowerSettingsNew as PowerOnIcon,
  Restaurant as RestaurantIcon,
  SwapHoriz as SwapHorizIcon,
  Tune as TuneIcon,
  WarningAmber as WarningAmberIcon,
} from "@mui/icons-material";
import CancelIcon from "@mui/icons-material/Cancel";
import {
  Avatar,
  Box,
  capitalize,
  Chip,
  Collapse,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Tooltip,
  Typography,
  type SxProps,
  type Theme,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import Image from "next/image";
import { Fragment, ReactNode, useState } from "react";
import {
  ProductionRow,
  ProductionSortKey,
  RowConstruction,
  SortDirection,
  worksiteLabel,
} from "./productionTypes";

type ColumnId =
  | "actions"
  | "plot"
  | "rarity"
  | "terrain"
  | "plotStatus"
  | "affinity"
  | "region"
  | "worksite"
  | "rewards"
  | "netDec"
  | "basePP"
  | "boostedPP"
  | "powered"
  | "boosts"
  | "workers"
  | "totem"
  | "title";

interface HeadCell {
  id: ColumnId;
  /** Column this sorts by; omit when the column has nothing to sort on. */
  sortKey?: ProductionSortKey;
  label: string;
  /** Abbreviation shown when the table is too narrow for the full label. */
  shortLabel?: string;
  /** Header tooltip — falls back to the label, so short labels stay readable. */
  tooltip?: string;
  numeric: boolean;
  sortable: boolean;
  /** Lower bound for the column; the browser may grow it past this. */
  minWidth?: number;
  /** Upper bound; longer content is ellipsised rather than widening the table. */
  maxWidth?: number;
}

const HEAD_CELLS: HeadCell[] = [
  {
    id: "actions",
    label: "Actions",
    numeric: false,
    sortable: false,
  },
  {
    id: "plot",
    sortKey: "label",
    label: "Plot",
    numeric: false,
    sortable: true,
    minWidth: 90,
  },
  {
    id: "rarity",
    sortKey: "rarity",
    label: "Rarity",
    shortLabel: "R",
    numeric: false,
    sortable: true,
  },
  {
    id: "terrain",
    sortKey: "deedType",
    label: "Terrain",
    shortLabel: "T",
    numeric: false,
    sortable: true,
  },
  {
    id: "plotStatus",
    sortKey: "plotStatus",
    label: "Status",
    shortLabel: "S",
    tooltip: "Plot Status",
    numeric: false,
    sortable: true,
  },
  {
    id: "affinity",
    label: "Affinity",
    shortLabel: "A",
    tooltip:
      "The plot's terrain affinity: its food and stone on a worksite. On a building, what its work orders use: the food, plus the stone on an Artifice Assembly; Mill work orders use Grain.",
    numeric: false,
    sortable: false,
  },
  {
    id: "region",
    sortKey: "regionNumber",
    label: "Region",
    numeric: false,
    sortable: true,
    minWidth: 72,
    maxWidth: 120,
  },
  {
    id: "worksite",
    sortKey: "worksiteType",
    label: "Worksite / Building",
    numeric: false,
    sortable: true,
    minWidth: 84,
    maxWidth: 140,
  },
  {
    id: "rewards",
    sortKey: "rewardsPerHour",
    label: "Rewards/hr",
    numeric: true,
    sortable: true,
    minWidth: 104,
  },
  {
    id: "netDec",
    sortKey: "netDEC",
    label: "Net DEC/hr",
    shortLabel: "D/hr",
    numeric: true,
    sortable: true,
    minWidth: 96,
  },
  {
    id: "basePP",
    sortKey: "basePP",
    label: "Base PP",
    shortLabel: "BaPP",
    tooltip:
      "Base PP of the workers after the cap: 100,000 on a worksite; on a building the lower of its level and foreman cap.",
    numeric: true,
    sortable: true,
    minWidth: 72,
  },
  {
    id: "boostedPP",
    sortKey: "boostedPP",
    label: "Boosted PP",
    shortLabel: "BoPP",
    tooltip:
      "PP with all boosts: the harvest PP on a worksite, the work order PP per hour on a building.",
    numeric: true,
    sortable: true,
    minWidth: 84,
  },
  {
    id: "powered",
    sortKey: "powered",
    label: "Powered",
    shortLabel: "P",
    numeric: false,
    sortable: true,
  },
  {
    id: "boosts",
    label: "Boosts",
    shortLabel: "B",
    tooltip: "Positive Terrain Boosts",
    numeric: false,
    sortable: false,
  },
  {
    id: "workers",
    sortKey: "workerCount",
    label: "Workers",
    numeric: true,
    sortable: true,
    minWidth: 64,
  },
  {
    id: "totem",
    label: "Totem",
    shortLabel: "T",
    sortKey: "totem",
    numeric: false,
    sortable: true,
  },
  {
    id: "title",
    label: "Title",
    shortLabel: "T",
    sortKey: "title",
    numeric: false,
    sortable: true,
  },
];

/**
 * Width reserved at the right of every sortable column for the sort arrow.
 *
 * The arrow is drawn absolutely rather than inline, and the gutter is applied
 * to the header *and* the body cells — so the header label lines up exactly
 * with the column's content, and sorting never shifts the layout.
 */
const SORT_GUTTER = "14px";

function columnSx(cell: HeadCell): SxProps<Theme> {
  // Tight vertical rhythm — the table is dense enough that the default
  // `size="small"` padding is the main thing costing height.
  return {
    py: 0.25,
    pl: 0.5,
    pr: cell.sortable ? SORT_GUTTER : 0.5,
    minWidth: cell.minWidth,
    maxWidth: cell.maxWidth,
    ...(cell.maxWidth
      ? { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
      : null),
  };
}

function columnAlign(cell: HeadCell): "left" | "right" {
  return cell.numeric ? "right" : "left";
}

const COLUMNS = Object.fromEntries(
  HEAD_CELLS.map((cell) => [cell.id, cell])
) as Record<ColumnId, HeadCell>;

/**
 * Alignment and sizing for one column, shared by its header and body cells so
 * the two can never drift apart.
 */
function cellProps(id: ColumnId): {
  align: "left" | "right";
  sx: SxProps<Theme>;
} {
  const cell = COLUMNS[id];
  return { align: columnAlign(cell), sx: columnSx(cell) };
}

/**
 * Full labels are shown when the table has room; below that the abbreviation
 * takes over, with the full name still in the tooltip. A container query
 * rather than a viewport one, so docking the filter panel switches them too.
 */
const FULL_LABEL_QUERY = "@container production-table (min-width: 1280px)";

/** The plot's terrain emblem (River, Desert, …); "—" when unsurveyed. */
function TerrainIcon({ deedType }: { deedType: string }) {
  const src = deedType ? getDeedGeographyImg(deedType) : null;
  if (!src) return <>—</>;
  return (
    <Tooltip title={deedType} placement="top" followCursor>
      <Box
        component="img"
        src={src}
        alt={deedType}
        sx={{ width: 18, height: 18, display: "block" }}
      />
    </Tooltip>
  );
}

function HeaderLabel({ cell }: { cell: HeadCell }) {
  if (!cell.shortLabel) return <>{cell.label}</>;
  return (
    <>
      <Box component="span" sx={{ [FULL_LABEL_QUERY]: { display: "none" } }}>
        {cell.shortLabel}
      </Box>
      <Box
        component="span"
        sx={{ display: "none", [FULL_LABEL_QUERY]: { display: "inline" } }}
      >
        {cell.label}
      </Box>
    </>
  );
}

/** Short "2h 15m" style remaining-time text for the construction badge. */
function remainingLabel(endsAtMs: number | null, nowMs: number): string | null {
  if (endsAtMs == null) return null;
  const ms = endsAtMs - nowMs;
  if (ms <= 0) return null;
  const totalMinutes = Math.floor(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

/**
 * Compact in-table marker for a plot with a construction project.
 *
 * Reads only from the row's own `construction` block — no extra state or
 * request. Kept to a single small chip so the table stays dense; the detail
 * (target building, time left) lives in the tooltip.
 */
function ConstructionBadge({
  construction,
  nowMs,
}: {
  construction: RowConstruction;
  nowMs: number;
}) {
  if (!construction.isConstruction) return null;

  const remaining = remainingLabel(construction.endsAtMs, nowMs);
  const target = construction.buildingWorksite;
  const readyToFeed = construction.isReadyToFeed;

  return (
    <Tooltip
      title={
        readyToFeed
          ? `Construction finished${target ? ` (${target})` : ""} — feed the workers to activate it.`
          : `Building${target ? ` a ${target}` : ""}${remaining ? ` — ${remaining} left` : ""}.`
      }
      placement="top"
    >
      <Chip
        size="small"
        icon={
          readyToFeed ? (
            <RestaurantIcon sx={{ fontSize: "0.8rem !important" }} />
          ) : (
            <BuildIcon sx={{ fontSize: "0.8rem !important" }} />
          )
        }
        color={readyToFeed ? "success" : "warning"}
        variant="outlined"
        label={readyToFeed ? "Feed" : (remaining ?? "Building")}
        sx={{ height: 18, fontSize: "0.62rem", ml: 0.5 }}
      />
    </Tooltip>
  );
}

export interface ProductionTableProps {
  rows: ProductionRow[];
  sortKey: ProductionSortKey;
  sortDir: SortDirection;
  busy: boolean;
  /** deed_uids whose Configure panel is expanded. */
  expandedDeedUids: Set<string>;
  /** Shared "now" for construction progress — re-stamped when data reloads. */
  nowMs: number;
  onSort: (key: ProductionSortKey) => void;
  onAction: (kind: ProductionActionKind, row: ProductionRow) => void;
  /** Open the Change worksite dialog for this row. */
  onChangeWorksite: (row: ProductionRow) => void;
  onToggleConfigure: (deedUid: string) => void;
  /** Render the Configure panel for an expanded row. */
  renderConfigure: (deedUid: string) => ReactNode;
}

const COLUMN_COUNT = HEAD_CELLS.length;

function isMagical(plotStatus: string): boolean {
  return plotStatus.toLowerCase() === "magical";
}

function showPositiveTerrainBoosts(biomeModifiers: BiomeModifiers) {
  return (
    <Stack direction="row" spacing={0.25}>
      {Object.entries(biomeModifiers)
        .filter(([, modifier]) => modifier > 0)
        .map(([biome, modifier]) => {
          return (
            <Tooltip
              key={biome}
              title={`${biome}: +${modifier * 100}%`}
              placement={"top"}
              followCursor={true}
            >
              <Avatar
                src={getElementIconUrl(biome)}
                sx={{
                  height: 18,
                  width: 18,
                }}
              />
            </Tooltip>
          );
        })}
    </Stack>
  );
}

function renderTotemBoost(totemBoost: number) {
  const totemTier = Object.keys(totemModifiers).find(
    (tier) => totemModifiers[tier as TotemTier] === totemBoost
  ) as TotemTier;
  const totemIconUrl = totemIconMap[totemTier];
  return (
    <Tooltip
      title={`${capitalize(totemTier)} Totem: +${totemBoost * 100}%`}
      placement="top"
      followCursor
    >
      <Avatar
        src={totemIconUrl}
        alt={`${capitalize(totemTier)} Totem`}
        variant="square"
        sx={{
          height: 18,
          width: 18,
        }}
      />
    </Tooltip>
  );
}

const renderTitle = (title: number) => {
  const titleTier = Object.keys(titleModifiers).find(
    (tier) => titleModifiers[tier as TitleTier] === title
  ) as TitleTier;
  const titleIconUrl = titleIconMap[titleTier];
  const borderColor: Record<TitleTier, string> = {
    rare: "blue",
    epic: "purple",
    legendary: "orange",
  };

  return (
    <Tooltip
      title={`${capitalize(titleTier)} Title: +${title * 100}%`}
      placement="top"
      followCursor
    >
      <Avatar
        src={titleIconUrl}
        sx={{
          border: `2px solid ${borderColor[titleTier] ?? "transparent"}`,
          height: 22,
          width: 22,
        }}
      />
    </Tooltip>
  );
};

export default function ProductionTable({
  rows,
  sortKey,
  sortDir,
  busy,
  expandedDeedUids,
  nowMs,
  onSort,
  onAction,
  onChangeWorksite,
  onToggleConfigure,
  renderConfigure,
}: ProductionTableProps) {
  const [actionMenu, setActionMenu] = useState<{
    anchorEl: HTMLElement;
    row: ProductionRow;
  } | null>(null);

  const closeActionMenu = () => setActionMenu(null);

  const runAction = (kind: ProductionActionKind) => {
    if (actionMenu) onAction(kind, actionMenu.row);
    closeActionMenu();
  };

  const menuRow = actionMenu?.row;

  return (
    <>
      <TableContainer
        sx={{ containerType: "inline-size", containerName: "production-table" }}
      >
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {HEAD_CELLS.map((cell) => (
                <TableCell
                  key={cell.id}
                  {...cellProps(cell.id)}
                  sortDirection={
                    cell.sortKey && sortKey === cell.sortKey ? sortDir : false
                  }
                  sx={{ ...columnSx(cell), position: "relative" }}
                >
                  <Tooltip
                    title={cell.tooltip ?? cell.label}
                    placement={"top"}
                    followCursor={true}
                  >
                    {cell.sortable && cell.sortKey ? (
                      <TableSortLabel
                        active={sortKey === cell.sortKey}
                        direction={sortKey === cell.sortKey ? sortDir : "asc"}
                        onClick={() => onSort(cell.sortKey!)}
                        // The arrow is drawn in the gutter below instead, so the
                        // label keeps the column's own alignment.
                        sx={{
                          "& .MuiTableSortLabel-icon": { display: "none" },
                        }}
                      >
                        <HeaderLabel cell={cell} />
                      </TableSortLabel>
                    ) : (
                      <span>
                        <HeaderLabel cell={cell} />
                      </span>
                    )}
                  </Tooltip>
                  {cell.sortKey === sortKey && (
                    <ArrowDownwardIcon
                      sx={{
                        position: "absolute",
                        right: 0,
                        top: "50%",
                        fontSize: 13,
                        color: "text.secondary",
                        pointerEvents: "none",
                        transform:
                          sortDir === "asc"
                            ? "translateY(-50%) rotate(180deg)"
                            : "translateY(-50%)",
                      }}
                    />
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, i) => (
              <Fragment key={r.deedUid}>
                <TableRow
                  hover
                  onClick={(event) => {
                    if (r.listed) return;
                    if (
                      (event.target as HTMLElement).closest(
                        "button, a, input, [role=button]"
                      )
                    )
                      return;
                    onToggleConfigure(r.deedUid);
                  }}
                  sx={(theme) => ({
                    cursor: r.listed ? undefined : "pointer",
                    backgroundColor:
                      i % 2 === 1
                        ? alpha(theme.palette.primary.main, 0.08)
                        : undefined,
                  })}
                >
                  <TableCell {...cellProps("actions")}>
                    <Stack direction="row" spacing={0}>
                      <Tooltip title="Plot actions">
                        <span>
                          <IconButton
                            size="small"
                            aria-label={`Actions for ${r.label}`}
                            disabled={busy}
                            onClick={(event) =>
                              setActionMenu({
                                anchorEl: event.currentTarget,
                                row: r,
                              })
                            }
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip
                        title={
                          r.listed
                            ? "Plot is listed on the market — cancel the listing to configure"
                            : "Configure plot"
                        }
                      >
                        <span>
                          <IconButton
                            size="small"
                            color={
                              expandedDeedUids.has(r.deedUid)
                                ? "primary"
                                : "default"
                            }
                            disabled={r.listed}
                            onClick={() => onToggleConfigure(r.deedUid)}
                          >
                            <TuneIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                  <TableCell {...cellProps("plot")}>{r.label}</TableCell>
                  <TableCell {...cellProps("rarity")}>
                    <Tooltip
                      title={r.rarity}
                      placement={"top"}
                      followCursor={true}
                    >
                      <span>
                        <Image
                          src={getDeedRarityIcon(r.rarity)}
                          alt={r.rarity}
                          width={18}
                          height={18}
                        />
                      </span>
                    </Tooltip>
                  </TableCell>
                  <TableCell {...cellProps("terrain")}>
                    <TerrainIcon deedType={r.deedType} />
                  </TableCell>
                  <TableCell {...cellProps("plotStatus")}>
                    <Stack direction="row" spacing={0.25} alignItems="center">
                      <Tooltip
                        title={r.plotStatus}
                        placement={"top"}
                        followCursor={true}
                      >
                        <span>
                          <Image
                            src={getPlotStatusIcon(r.plotStatus)}
                            alt={r.plotStatus}
                            width={18}
                            height={18}
                          />
                        </span>
                      </Tooltip>
                      {isMagical(r.plotStatus) && r.magicType && (
                        <Tooltip
                          title={`${r.plotStatus}: ${r.magicType}`}
                          placement={"top"}
                          followCursor={true}
                        >
                          <span>
                            <Image
                              src={getElementIconUrl(r.magicType)}
                              alt={r.magicType}
                              width={18}
                              height={18}
                            />
                          </span>
                        </Tooltip>
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell {...cellProps("affinity")}>
                    <AffinityIcons
                      deedType={r.deedType || null}
                      shorthand={r.buildingShorthand}
                    />
                  </TableCell>
                  <TableCell {...cellProps("region")}>
                    <Typography variant="body2" noWrap>
                      {r.regionName || r.regionNumber}
                    </Typography>
                  </TableCell>
                  <TableCell {...cellProps("worksite")}>
                    <Stack
                      direction="row"
                      alignItems="center"
                      sx={{ minWidth: 0 }}
                    >
                      <Typography variant="body2" noWrap>
                        {capitalize(
                          worksiteLabel(r.worksiteType).toLowerCase()
                        )}
                      </Typography>
                      <ConstructionBadge
                        construction={r.construction}
                        nowMs={nowMs}
                      />
                    </Stack>
                  </TableCell>
                  <TableCell {...cellProps("rewards")}>
                    {r.rewardsPerHour > 0
                      ? renderResourceChip(
                          r.tokenSymbol as Resource,
                          r.rewardsPerHour
                        )
                      : "—"}
                  </TableCell>
                  <TableCell {...cellProps("netDec")}>
                    <Stack
                      direction="row"
                      gap={0.25}
                      alignItems="center"
                      justifyContent="flex-end"
                    >
                      <Typography
                        variant="body2"
                        color={
                          r.netDEC > 0
                            ? "success.main"
                            : r.netDEC < 0
                              ? "error.main"
                              : "text.secondary"
                        }
                        noWrap
                      >
                        {formatNumber(r.netDEC, { maximumFractionDigits: 2 })}
                      </Typography>
                      {r.netDecEstimated && (
                        <Tooltip title={TAX_ESTIMATE_NOTE}>
                          <WarningAmberIcon
                            fontSize="inherit"
                            color="warning"
                            sx={{ cursor: "help" }}
                          />
                        </Tooltip>
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell {...cellProps("basePP")}>
                    {r.buildingBasePpCap !== null ? (
                      <Tooltip
                        title={`Building cap ${formatInt(r.buildingBasePpCap)} (the lower of its level and foreman cap)`}
                      >
                        <span>{formatInt(r.basePP)}</span>
                      </Tooltip>
                    ) : (
                      formatInt(r.basePP)
                    )}
                  </TableCell>
                  <TableCell {...cellProps("boostedPP")}>
                    {formatInt(r.boostedPP)}
                  </TableCell>
                  <TableCell {...cellProps("powered")}>
                    {r.powered ? (
                      <Avatar
                        src={land_runi_power_core_icon_url}
                        alt={"Powered"}
                        sx={{ width: 16, height: 16 }}
                      />
                    ) : (
                      <CancelIcon sx={{ fontSize: 16, color: "error.main" }} />
                    )}
                  </TableCell>
                  <TableCell {...cellProps("boosts")}>
                    {showPositiveTerrainBoosts(r.biomeModifiers)}
                  </TableCell>
                  <TableCell {...cellProps("workers")}>
                    {r.workerCount}/{r.maxWorkers}
                  </TableCell>
                  <TableCell {...cellProps("totem")}>
                    {r.totemBoost > 0 ? renderTotemBoost(r.totemBoost) : "-"}
                  </TableCell>
                  <TableCell {...cellProps("title")}>
                    {r.titleBoost > 0 ? renderTitle(r.titleBoost) : "-"}
                  </TableCell>
                </TableRow>
                <TableRow>
                  <TableCell
                    colSpan={COLUMN_COUNT}
                    sx={{ py: 0, borderBottom: "none" }}
                  >
                    <Collapse
                      in={expandedDeedUids.has(r.deedUid)}
                      timeout="auto"
                      unmountOnExit
                    >
                      {expandedDeedUids.has(r.deedUid) &&
                        renderConfigure(r.deedUid)}
                    </Collapse>
                  </TableCell>
                </TableRow>
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Menu
        anchorEl={actionMenu?.anchorEl ?? null}
        open={Boolean(actionMenu)}
        onClose={closeActionMenu}
      >
        {menuRow && (
          <MenuItem
            component="a"
            href={getManageLinkPlot(menuRow.regionNumber, menuRow.plotId)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={closeActionMenu}
          >
            <ListItemIcon>
              <OpenInNewIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Open in Splinterlands</ListItemText>
          </MenuItem>
        )}
        {menuRow && (
          <MenuItem
            disabled={busy || menuRow.listed}
            onClick={() => runAction(menuRow.powered ? "unpower" : "powerOn")}
          >
            <ListItemIcon>
              {menuRow.powered ? (
                <PowerOffIcon fontSize="small" color="warning" />
              ) : (
                <PowerOnIcon fontSize="small" color="success" />
              )}
            </ListItemIcon>
            <ListItemText>
              {menuRow.powered ? "Unpower" : "Power on"}
            </ListItemText>
          </MenuItem>
        )}
        {menuRow && (
          <MenuItem
            disabled={busy || menuRow.listed || menuRow.construction.isMythic}
            onClick={() => {
              onChangeWorksite(menuRow);
              closeActionMenu();
            }}
          >
            <ListItemIcon>
              <SwapHorizIcon fontSize="small" color="primary" />
            </ListItemIcon>
            <ListItemText>Change worksite</ListItemText>
          </MenuItem>
        )}
        {menuRow && (
          <MenuItem
            disabled={busy || menuRow.workerCount === 0}
            onClick={() => runAction("removeWorkers")}
          >
            <ListItemIcon>
              <PersonRemoveIcon fontSize="small" color="warning" />
            </ListItemIcon>
            <ListItemText>Remove workers (and Runi)</ListItemText>
          </MenuItem>
        )}
        {menuRow && (
          <MenuItem
            disabled={busy || !menuRow.hasStakedItems}
            onClick={() => runAction("empty")}
          >
            <ListItemIcon>
              <DeleteSweepIcon fontSize="small" color="error" />
            </ListItemIcon>
            <ListItemText>Empty plot</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
