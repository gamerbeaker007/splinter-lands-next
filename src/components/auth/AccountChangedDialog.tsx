"use client";

import { useBroadcastProgress } from "@/hooks/useBroadcastProgress";
import { useSplSession } from "@/hooks/useSplSession";
import { useAuth } from "@/lib/frontend/context/AuthContext";
import { reloadForAccount } from "@/lib/frontend/reloadForAccount";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";

/**
 * All tabs share one session cookie, so switching accounts in one tab leaves
 * the others showing the old account on the new account's session. This blocks
 * such a tab until it reloads. Not an automatic reload, and not while a
 * broadcast runs: that would cut the run off between batches.
 */
export default function AccountChangedDialog() {
  const { user, switching } = useAuth();
  const session = useSplSession();
  const broadcasting = useBroadcastProgress() !== null;

  const changed =
    !!user && !!session && session.username !== user.username.toLowerCase();

  return (
    <Dialog open={changed && !switching && !broadcasting}>
      <DialogTitle>Account changed</DialogTitle>
      <DialogContent>
        <DialogContentText>
          You are now logged in as {session?.username}, but this tab still shows{" "}
          {user?.username}. Reload to continue.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={reloadForAccount}>
          Reload
        </Button>
      </DialogActions>
    </Dialog>
  );
}
