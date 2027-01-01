"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import {
  addAltAccountAction,
  getAccountGroupAction,
  removeAltAccountAction,
} from "@/lib/backend/actions/account/account-settings-actions";
import { getSplMaintenanceStatus } from "@/lib/backend/actions/auth-actions";
import { useAuth } from "@/lib/frontend/context/AuthContext";
import { usePlayer } from "@/lib/frontend/context/PlayerContext";
import { formatError } from "@/lib/frontend/errorFormat";
import { reloadForAccount } from "@/lib/frontend/reloadForAccount";
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material";
import Image from "next/image";
import { useState } from "react";
import AccountSettingsDialog from "./AccountSettingsDialog";
import HiveAvatar from "./HiveAvatar";
import LoginDialog from "./LoginDialog";
import SwitchAccountDialog from "./SwitchAccountDialog";
import UserMenu from "./UserMenu";

const checkMaintenance = async () =>
  (await getSplMaintenanceStatus()).maintenance;

interface LoginComponentProps {
  compact?: boolean;
  showNameOnDesktop?: boolean;
}

export default function LoginComponent({
  compact = false,
  showNameOnDesktop = false,
}: LoginComponentProps) {
  const { user, loading } = useAuth();

  // Show loading state from useAuth on initial app load
  if (loading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", p: 1 }}>
        <CircularProgress size={20} />
      </Box>
    );
  }

  return user ? (
    <UserAccount
      key={user.username}
      username={user.username.toLowerCase()}
      compact={compact}
      showNameOnDesktop={showNameOnDesktop}
    />
  ) : (
    <SignIn compact={compact} />
  );
}

function SignIn({ compact }: { compact: boolean }) {
  const { login, clearError } = useAuth();
  const [open, setOpen] = useState(false);

  const handleClose = () => {
    setOpen(false);
    clearError();
  };

  const logo = (size: number, alt: string) => (
    <Image
      src="/images/Splinterlands.avif"
      alt={alt}
      width={size}
      height={size}
    />
  );

  return (
    <>
      {compact ? (
        <Tooltip title="Sign In">
          <IconButton onClick={() => setOpen(true)} size="small">
            {logo(24, "Sign In")}
          </IconButton>
        </Tooltip>
      ) : (
        <Button
          onClick={() => setOpen(true)}
          variant="outlined"
          startIcon={logo(20, "")}
          sx={{ textTransform: "none" }}
        >
          Sign In
        </Button>
      )}
      <LoginDialog
        open={open}
        onClose={handleClose}
        onLogin={(username) => login(username)}
        checkMaintenance={checkMaintenance}
      />
    </>
  );
}

interface UserAccountProps {
  username: string;
  compact: boolean;
  showNameOnDesktop: boolean;
}

function UserAccount({
  username,
  compact,
  showNameOnDesktop,
}: UserAccountProps) {
  const { logout, requestSplToken, switchAccount } = useAuth();
  const { setSelectedPlayer } = usePlayer();

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);

  // Read on the first opening of the menu, not on every page load.
  const [wanted, setWanted] = useState(false);
  const {
    data: group,
    error: groupError,
    refetch,
  } = useAsyncData(
    wanted ? username : null,
    () => getAccountGroupAction(username),
    { errorMessage: "Could not load your accounts" }
  );

  const handleOpenMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
    setWanted(true);
    if (groupError) void refetch();
  };

  const handleSwitch = async (account: string) => {
    setSwitchingTo(account);
    setSwitchError(null);
    try {
      await switchAccount(account);
      setSelectedPlayer(account);
      reloadForAccount();
    } catch (err) {
      setSwitchError(formatError(err));
    }
  };

  const handleAddAlt = async (account: string) => {
    // Known answers first, so Keychain doesn't ask for a useless signature.
    const normalized = account.toLowerCase();
    if (group?.main.toLowerCase() === normalized) {
      throw new Error(`@${account} is your main account`);
    }
    if (group?.alts.some((member) => member.toLowerCase() === normalized)) {
      throw new Error(`@${account} is already one of your alt accounts`);
    }
    const token = await requestSplToken(account);
    const result = await addAltAccountAction(username, token);
    if (!result.group) throw new Error(result.error);
    await refetch({ silent: true });
  };

  const handleRemoveAlt = async (account: string) => {
    const result = await removeAltAccountAction(username, account);
    if (result.error) throw new Error(result.error);
    await refetch({ silent: true });
  };

  return (
    <>
      <Tooltip title={compact ? username : ""}>
        <ButtonBase
          onClick={handleOpenMenu}
          aria-label={`Account menu of ${username}`}
          aria-haspopup="menu"
          sx={{
            gap: 1,
            p: compact ? 0.5 : 1,
            borderRadius: 1,
            "&:hover": { backgroundColor: "action.hover" },
          }}
        >
          <HiveAvatar username={username} />
          {(!compact || showNameOnDesktop) && (
            <Typography
              variant="body2"
              sx={{
                fontWeight: 500,
                display: showNameOnDesktop
                  ? { xs: "none", sm: "block" }
                  : "block",
              }}
            >
              {username}
            </Typography>
          )}
        </ButtonBase>
      </Tooltip>

      <UserMenu
        anchorEl={anchorEl}
        username={username}
        group={group}
        error={groupError}
        onClose={() => setAnchorEl(null)}
        onSwitch={handleSwitch}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={() => void logout()}
      />
      <AccountSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        username={username}
        group={group}
        error={groupError}
        onSwitch={handleSwitch}
        onAddAlt={handleAddAlt}
        onRemoveAlt={handleRemoveAlt}
        checkMaintenance={checkMaintenance}
      />
      <SwitchAccountDialog
        account={switchingTo}
        error={switchError}
        onRetry={() => switchingTo && void handleSwitch(switchingTo)}
        onClose={() => setSwitchingTo(null)}
      />
    </>
  );
}
