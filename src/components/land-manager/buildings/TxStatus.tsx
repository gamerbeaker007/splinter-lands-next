"use client";

import { useBroadcastProgress } from "@/hooks/useBroadcastProgress";
import type { BroadcastRunState } from "@/lib/frontend/broadcastProgress";
import { Launch as LaunchIcon } from "@mui/icons-material";
import {
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import type { TxBroadcast } from "./useTxBroadcast";

/** One line for the live phase of the tab's broadcast run. */
function phaseText(run: BroadcastRunState | null): string {
  const of =
    run && run.totalBatches > 1
      ? ` (${run.batch ?? 1}/${run.totalBatches})`
      : "";
  switch (run?.phase) {
    case "retrying":
      return `Hive's per-block limit was hit, sign once more${of}…`;
    case "including":
      return `Sent, waiting for a Hive block${of}…`;
    case "confirming": {
      const ops =
        run.totalOps !== undefined && run.totalOps > 1
          ? ` (${run.settledOps ?? 0}/${run.totalOps})`
          : "";
      return `Sent, waiting for Splinterlands to confirm${ops}…`;
    }
    default:
      return `Waiting for Keychain${of}…`;
  }
}

/**
 * Compact broadcast status for a dialog's button bar, with a hivehub link.
 * While sending it reads the shared `broadcastProgress` state (the same one
 * `BroadcastStatusNotice` shows); afterwards the dialog's own result.
 */
export default function TxStatus({
  tx,
  successText,
}: {
  tx: Pick<TxBroadcast, "busy" | "error" | "result" | "confirmed">;
  successText: string;
}) {
  const progress = useBroadcastProgress();
  const live = tx.busy ? progress : null;
  const txId = live?.txIds[0] ?? tx.result?.txIds[0];

  let text: string | null = null;
  let color = "text.secondary";
  if (tx.error) {
    text = tx.error;
    color = "error.main";
  } else if (tx.confirmed) {
    text = successText;
    color = "success.main";
  } else if (tx.busy) {
    text = phaseText(live);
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
