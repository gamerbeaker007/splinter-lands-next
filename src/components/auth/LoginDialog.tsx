"use client";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import KeychainSignInForm from "./KeychainSignInForm";

interface LoginDialogProps {
  open: boolean;
  onClose: () => void;
  onLogin: (username: string) => Promise<void>;
  checkMaintenance: () => Promise<boolean>;
}

export default function LoginDialog({
  open,
  onClose,
  onLogin,
  checkMaintenance,
}: LoginDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Typography variant="body2" color="text.secondary" textAlign="center">
          Sign in with your Hive account using Keychain
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          <KeychainSignInForm
            onSubmit={onLogin}
            checkMaintenance={checkMaintenance}
          />
          <Typography
            variant="caption"
            color="text.secondary"
            textAlign="center"
          >
            By continuing, you agree to our{" "}
            <Link
              suppressHydrationWarning
              href="https://spl-stats.com/terms"
              target="_blank"
              rel="noopener noreferrer"
              variant="caption"
            >
              Terms of Service
            </Link>
            .
          </Typography>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
