"use client";

import { Launch as LaunchIcon } from "@mui/icons-material";
import {
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import type { TxBroadcast } from "./useTxBroadcast";

/** Compact broadcast status for a dialog's button bar, with a hivehub link. */
export default function TxStatus({
  tx,
  successText,
}: {
  tx: TxBroadcast;
  successText: string;
}) {
  const txId = tx.txIds[0];
  let text: string | null = null;
  let color = "text.secondary";
  if (tx.error) {
    text = tx.error;
    color = "error.main";
  } else if (tx.confirmed) {
    text = successText;
    color = "success.main";
  } else if (tx.signing) {
    text = "Waiting for Keychain…";
  } else if (tx.busy) {
    text = "Transmitted, waiting for confirmation…";
  }
  if (!text) return null;

  return (
    <Stack
      direction="row"
      spacing={0.75}
      alignItems="center"
      sx={{ flex: 1, minWidth: 0, pl: 1 }}
    >
      {tx.busy && <CircularProgress size={14} />}
      <Typography variant="caption" sx={{ color }} noWrap={!tx.error}>
        {text}
      </Typography>
      {txId && (
        <Tooltip title="View transaction on hivehub.dev">
          <IconButton
            size="small"
            component="a"
            href={`https://hivehub.dev/tx/${encodeURIComponent(txId)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View transaction"
          >
            <LaunchIcon fontSize="inherit" />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
}
