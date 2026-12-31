"use client";

import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";

interface SwitchAccountDialogProps {
  /** The account being switched to; null when no switch is going on. */
  account: string | null;
  error: string | null;
  onRetry: () => void;
  onClose: () => void;
}

/** Progress of an account switch. It can only be closed once it failed. */
export default function SwitchAccountDialog({
  account,
  error,
  onRetry,
  onClose,
}: SwitchAccountDialogProps) {
  return (
    <Dialog
      open={account !== null}
      onClose={error ? onClose : undefined}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle>Switch to {account}</DialogTitle>
      <DialogContent>
        {error ? (
          <Alert severity="error" variant="outlined">
            {error}
          </Alert>
        ) : (
          <Stack direction="row" spacing={2} alignItems="center">
            <CircularProgress size={20} />
            <Typography variant="body2" color="text.secondary">
              Confirm the signature in Keychain. The page reloads afterwards.
            </Typography>
          </Stack>
        )}
      </DialogContent>
      {error && (
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
          <Button variant="contained" onClick={onRetry}>
            Try again
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
