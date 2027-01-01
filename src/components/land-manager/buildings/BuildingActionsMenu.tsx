"use client";

import { useIsBroadcasting } from "@/hooks/useBroadcastProgress";
import {
  levelInfo,
  type WorkOrderCatalog,
} from "@/lib/shared/buildings/work-order-catalog";
import { playerWorkOrderHistoryHref } from "@/lib/shared/buildings/player-work-order-history";
import {
  getLandManagerProductionLink,
  getManageLinkPlot,
} from "@/lib/utils/deedUtil";
import {
  Add as AddIcon,
  FastForward as FastForwardIcon,
  OpenInNew as OpenInNewIcon,
  ReceiptLong as ReceiptLongIcon,
  Settings as SettingsIcon,
} from "@mui/icons-material";
import { ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import Link from "next/link";
import type { BuildingRow } from "./buildingRows";

/** Each opens its own dialog. */
export type BuildingAction =
  "place" | "speedUp" | "speedUpConstruction" | "settings";

export type OnBuildingAction = (
  action: BuildingAction,
  row: BuildingRow,
  orderId?: number
) => void;

export interface BuildingMenuTarget {
  anchorEl: HTMLElement;
  row: BuildingRow;
  /** Opened for one order (My Queue): speeding up means this order. */
  orderId?: number;
}

/** Whether another order fits in the queue (finished ones keep their spot). */
export function canPlaceWorkOrder(row: BuildingRow, catalog: WorkOrderCatalog) {
  const max =
    row.settings?.max_queue_size ??
    levelInfo(catalog[row.shorthand], row.level)?.maxQueueSize;
  return (
    row.constructionState === null &&
    max !== undefined &&
    row.queue.length < max
  );
}

export function placeDisabledReason(row: BuildingRow): string | null {
  if (row.constructionState === "building") {
    return "Building is under construction. Place work orders after construction finishes.";
  }
  if (row.constructionState === "readyToFeed") {
    return "Construction is finished but not activated yet. Feed workers first.";
  }
  return null;
}

const canSpeedUpConstruction = (row: BuildingRow) =>
  row.isOwn &&
  row.constructionState === "building" &&
  row.deed?.stakingDetail?.active_land_project_id != null;

/** The actions on one building, for the Buildings and My Queue tables. */
export default function BuildingActionsMenu({
  menu,
  catalog,
  onAction,
  onClose,
}: {
  menu: BuildingMenuTarget | null;
  catalog: WorkOrderCatalog;
  onAction: OnBuildingAction;
  onClose: () => void;
}) {
  // One broadcast at a time, also one started elsewhere in the tab.
  const busy = useIsBroadcasting();
  const menuRow = menu?.row;
  const canSpeedUp =
    menuRow?.ownOpenOrders.some(
      (order) => menu?.orderId === undefined || order.id === menu.orderId
    ) ?? false;
  const act = (action: BuildingAction, row: BuildingRow) => {
    onClose();
    onAction(action, row, menu?.orderId);
  };

  return (
    <Menu
      anchorEl={menu?.anchorEl ?? null}
      open={Boolean(menu)}
      onClose={onClose}
    >
      {menuRow && (
        <MenuItem
          component="a"
          href={getManageLinkPlot(menuRow.regionNumber, menuRow.plotId)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
        >
          <ListItemIcon>
            <OpenInNewIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Open in Splinterlands</ListItemText>
        </MenuItem>
      )}
      {menuRow && (
        // The owner's page: a rented building's orders are listed there.
        <MenuItem
          component={Link}
          href={playerWorkOrderHistoryHref(menuRow.owner, menuRow.plotId)}
          onClick={onClose}
        >
          <ListItemIcon>
            <ReceiptLongIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Open work order history</ListItemText>
        </MenuItem>
      )}
      {menuRow?.isOwn && (
        <MenuItem
          component={Link}
          href={getLandManagerProductionLink(
            menuRow.regionNumber,
            menuRow.tractNumber,
            menuRow.plotNumber
          )}
          onClick={onClose}
        >
          <ListItemIcon>
            <OpenInNewIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Open production page</ListItemText>
        </MenuItem>
      )}
      {menuRow && (
        <MenuItem
          disabled={busy || !canPlaceWorkOrder(menuRow, catalog)}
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
          disabled={busy || !canSpeedUp}
          onClick={() => act("speedUp", menuRow)}
        >
          <ListItemIcon>
            <FastForwardIcon fontSize="small" color="secondary" />
          </ListItemIcon>
          <ListItemText>
            Speed up work order
            {!canSpeedUp &&
              (menu?.orderId === undefined
                ? " (none of yours open)"
                : " (finished)")}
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
  );
}
