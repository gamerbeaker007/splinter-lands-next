"use client";

import { formatError } from "@/lib/frontend/errorFormat";
import { AccountGroup, MAX_ALT_ACCOUNTS } from "@/types/accountSettings";
import {
  Add as AddIcon,
  Close as CloseIcon,
  DeleteOutline as RemoveIcon,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { ReactNode, useState } from "react";
import HiveAvatar from "./HiveAvatar";
import KeychainSignInForm from "./KeychainSignInForm";

interface AccountSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  /** The logged-in account. */
  username: string;
  group: AccountGroup | undefined;
  error?: string | null;
  onSwitch: (account: string) => void;
  /** Signs in as the alt account and stores it; rejects with the reason. */
  onAddAlt: (account: string) => Promise<void>;
  onRemoveAlt: (account: string) => Promise<void>;
  checkMaintenance: () => Promise<boolean>;
}

const CARD_GRID = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
  gap: 1.5,
};

export default function AccountSettingsDialog({
  open,
  onClose,
  ...content
}: AccountSettingsDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        Account settings
        <IconButton onClick={onClose} aria-label="Close" size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {/* Mounted per opening, so its state starts fresh each time. */}
        <AccountSettingsContent {...content} />
      </DialogContent>
    </Dialog>
  );
}

function AccountSettingsContent({
  username,
  group,
  error,
  onSwitch,
  onAddAlt,
  onRemoveAlt,
  checkMaintenance,
}: Omit<AccountSettingsDialogProps, "open" | "onClose">) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  if (error) return <Alert severity="error">{error}</Alert>;
  if (!group) {
    return (
      <Box display="flex" justifyContent="center" p={3}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  const isMain = group.main === username;

  const handleAdd = async (account: string) => {
    await onAddAlt(account);
    setAdding(false);
  };

  const handleRemove = async (account: string) => {
    setRemoving(account);
    setRemoveError(null);
    try {
      await onRemoveAlt(account);
    } catch (err) {
      setRemoveError(formatError(err));
    } finally {
      setRemoving(null);
    }
  };

  return (
    <Stack spacing={2}>
      <Typography variant="subtitle2">Main account</Typography>
      <Box sx={CARD_GRID}>
        <AccountCard
          account={group.main}
          isCurrent={isMain}
          onSwitch={onSwitch}
        />
      </Box>

      <Typography variant="subtitle2">
        Alt accounts{group.alts.length > 0 && ` (${group.alts.length})`}
      </Typography>
      {group.alts.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No alt accounts yet.
        </Typography>
      ) : (
        <Box sx={CARD_GRID}>
          {group.alts.map((account) => (
            <AccountCard
              key={account}
              account={account}
              isCurrent={account === username}
              onSwitch={onSwitch}
              action={
                <Tooltip title="Remove alt account">
                  <span>
                    <IconButton
                      size="small"
                      aria-label={`Remove ${account}`}
                      disabled={removing !== null}
                      onClick={() => handleRemove(account)}
                    >
                      <RemoveIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              }
            />
          ))}
        </Box>
      )}
      {removeError && <Alert severity="error">{removeError}</Alert>}

      {adding ? (
        <Card variant="outlined" sx={{ p: 2 }}>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              Sign in with the alt account to confirm it is yours. You stay
              logged in as {username}.
            </Typography>
            <KeychainSignInForm
              onSubmit={handleAdd}
              checkMaintenance={checkMaintenance}
            />
            <Button size="small" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </Stack>
        </Card>
      ) : (
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          disabled={group.alts.length >= MAX_ALT_ACCOUNTS}
          onClick={() => setAdding(true)}
        >
          Add alt account
        </Button>
      )}
    </Stack>
  );
}

interface AccountCardProps {
  account: string;
  isCurrent: boolean;
  onSwitch: (account: string) => void;
  action?: ReactNode;
}

function AccountCard({
  account,
  isCurrent,
  onSwitch,
  action,
}: AccountCardProps) {
  return (
    <Card
      variant="outlined"
      sx={{
        display: "flex",
        alignItems: "center",
        borderColor: isCurrent ? "primary.main" : undefined,
      }}
    >
      <CardActionArea
        disabled={isCurrent}
        onClick={() => onSwitch(account)}
        sx={{
          p: 1.5,
          flex: 1,
          minWidth: 0,
          width: "auto",
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          textAlign: "left",
        }}
        aria-label={
          isCurrent ? `Current account ${account}` : `Switch to ${account}`
        }
      >
        <HiveAvatar username={account} size={40} />
        <Typography variant="body2" fontWeight={500} noWrap flexGrow={1}>
          {account}
        </Typography>
        {isCurrent ? (
          <Chip label="Current" size="small" color="primary" />
        ) : (
          <Typography variant="body2" color="primary.main">
            Switch
          </Typography>
        )}
      </CardActionArea>
      {action && <Box sx={{ pr: 1 }}>{action}</Box>}
    </Card>
  );
}
