"use client";

import { formatError } from "@/lib/frontend/errorFormat";
import { Construction } from "@mui/icons-material";
import {
  Alert,
  AlertTitle,
  Button,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Image from "next/image";
import { useState } from "react";

interface KeychainSignInFormProps {
  /** Signs in as `username` (trimmed, lower case); a rejection is shown here. */
  onSubmit: (username: string) => Promise<void>;
  /** Whether Splinterlands is in maintenance; asked after a failed sign-in. */
  checkMaintenance: () => Promise<boolean>;
}

/** Hive username + Keychain button, for logging in and for adding an alt account. */
export default function KeychainSignInForm({
  onSubmit,
  checkMaintenance,
}: KeychainSignInFormProps) {
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isMaintenance, setIsMaintenance] = useState(false);
  const [signing, setSigning] = useState(false);
  const name = username.trim();
  const disabled = signing || !name;

  const handleSubmit = async () => {
    if (disabled) return;
    setError(null);
    setIsMaintenance(false);
    setSigning(true);
    try {
      await onSubmit(name);
    } catch (err) {
      setError(formatError(err));
      checkMaintenance().then(
        setIsMaintenance,
        () => {} // the sign-in error itself is already shown
      );
    } finally {
      setSigning(false);
    }
  };

  return (
    <Stack spacing={3}>
      <TextField
        label="Hive Username"
        value={username}
        onChange={(e) => setUsername(e.target.value.toLowerCase())}
        onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        disabled={signing}
        fullWidth
        autoFocus
        placeholder="Enter your Hive username"
      />

      {error && (
        <Alert
          severity={isMaintenance ? "warning" : "error"}
          variant="outlined"
          icon={isMaintenance ? <Construction fontSize="inherit" /> : undefined}
        >
          {isMaintenance ? (
            <>
              <AlertTitle>Splinterlands is under maintenance</AlertTitle>
              The game API is temporarily unavailable. Please try again later.
            </>
          ) : (
            error
          )}
        </Alert>
      )}

      {signing && (
        <Stack
          direction="row"
          spacing={2}
          alignItems="center"
          justifyContent="center"
        >
          <CircularProgress size={20} />
          <Typography variant="body2" color="text.secondary">
            Waiting for Keychain signature...
          </Typography>
        </Stack>
      )}

      <Button
        onClick={handleSubmit}
        variant="contained"
        size="large"
        disabled={disabled}
        fullWidth
        sx={{
          p: 0,
          minHeight: 48,
          minWidth: 120,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <Image
          src="/images/HiveKeychainInlogButton.png"
          alt="Sign In with Keychain"
          fill
          sizes="(max-width: 600px) 100vw, 120px"
          style={{ objectFit: "contain", opacity: disabled ? 0.5 : 1 }}
        />
      </Button>
    </Stack>
  );
}
