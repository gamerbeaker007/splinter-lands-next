"use client";

import { AccountGroup, MAX_MENU_ALT_ACCOUNTS } from "@/types/accountSettings";
import {
  Check as CheckIcon,
  Logout as LogoutIcon,
  Settings as SettingsIcon,
  SwitchAccount as SwitchAccountIcon,
} from "@mui/icons-material";
import {
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
} from "@mui/material";
import HiveAvatar from "./HiveAvatar";

interface UserMenuProps {
  anchorEl: HTMLElement | null;
  /** The logged-in account. */
  username: string;
  /** Undefined while loading or when it failed: only the current account shows. */
  group: AccountGroup | undefined;
  error?: string | null;
  onClose: () => void;
  onSwitch: (account: string) => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

/** Main account, its alt accounts (indented), settings and logout. */
export default function UserMenu({
  anchorEl,
  username,
  group,
  error,
  onClose,
  onSwitch,
  onOpenSettings,
  onLogout,
}: UserMenuProps) {
  const { main, alts } = group ?? { main: username, alts: [] };
  const run = (action: () => void) => () => {
    onClose();
    action();
  };

  const accountItem = (account: string, isAlt: boolean) => {
    const isCurrent = account === username;
    return (
      <MenuItem
        key={account}
        dense={isAlt}
        selected={isCurrent}
        onClick={isCurrent ? onClose : run(() => onSwitch(account))}
        sx={{ pl: isAlt ? 4 : 2 }}
      >
        <ListItemIcon>
          <HiveAvatar username={account} size={isAlt ? 20 : 24} />
        </ListItemIcon>
        <ListItemText primary={account} />
        {isCurrent && (
          <CheckIcon
            fontSize="small"
            titleAccess="Current account"
            sx={{ ml: 2 }}
          />
        )}
      </MenuItem>
    );
  };

  return (
    <Menu
      anchorEl={anchorEl}
      open={Boolean(anchorEl)}
      onClose={onClose}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      transformOrigin={{ vertical: "top", horizontal: "right" }}
    >
      {accountItem(main, false)}
      {alts
        .slice(0, MAX_MENU_ALT_ACCOUNTS)
        .map((account) => accountItem(account, true))}
      {alts.length > MAX_MENU_ALT_ACCOUNTS && (
        <MenuItem dense onClick={run(onOpenSettings)} sx={{ pl: 4 }}>
          <ListItemIcon>
            <SwitchAccountIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Switch other account" />
        </MenuItem>
      )}
      {error && (
        <MenuItem dense disabled>
          Could not load alt accounts
        </MenuItem>
      )}
      <Divider />
      <MenuItem onClick={run(onOpenSettings)}>
        <ListItemIcon>
          <SettingsIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText primary="Settings" />
      </MenuItem>
      <MenuItem onClick={run(onLogout)}>
        <ListItemIcon>
          <LogoutIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText primary="Logout" />
      </MenuItem>
    </Menu>
  );
}
