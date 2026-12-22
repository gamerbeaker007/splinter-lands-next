"use client";

import { useDerivedState } from "@/hooks/useSyncedState";
import { formatNumber } from "@/lib/formatters";
import { Undo } from "@mui/icons-material";
import { IconButton, InputAdornment, TextField, Tooltip } from "@mui/material";

interface Props {
  /** The value in use (the override when there is one). */
  value: number | null;
  /** The measured value, before any override; null when unknown. */
  original: number | null;
  overridden: boolean;
  /** A number sets the override; null removes it. */
  onChange: (value: number | null) => void;
  /** E.g. "PP/h" or "net /h", for the tooltip. */
  unit: string;
  /** Lowest value accepted (net /h may be negative, PP may not). */
  min?: number;
  ariaLabel: string;
}

/**
 * As typed in the field: "." for decimals and no thousands separator, so it
 * reads the same in every locale (a browser number field would show the
 * system's decimal comma, which looks like a thousands separator next to the
 * app's English numbers).
 */
function display(value: number | null): string {
  return value === null ? "" : String(Math.round(value * 100) / 100);
}

/** "1234.5", "1234,5" or "-12" → number; null for anything else. */
function parseDecimal(text: string): number | null {
  const normalized = text.replace(/\s/g, "").replace(",", ".");
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

const fmt = (n: number | null) =>
  n === null ? "unknown" : formatNumber(n, { maximumFractionDigits: 3 });

/**
 * A number the plan uses that the player can replace to simulate a change
 * (a faster building, more production). Committed on blur or Enter; an
 * overridden value is coloured, its tooltip names the real one, and the undo
 * button (or clearing the field) restores it.
 */
export default function OverrideField({
  value,
  original,
  overridden,
  onChange,
  unit,
  min,
  ariaLabel,
}: Props) {
  const shown = display(value);
  const [draft, setDraft] = useDerivedState(value, display);
  const commit = () => {
    const trimmed = draft.trim();
    // Untouched: keep the exact value (the field shows it rounded).
    if (trimmed === shown) return;
    if (trimmed === "") {
      if (overridden) onChange(null);
      else setDraft(shown);
      return;
    }
    const next = parseDecimal(trimmed);
    if (next === null || (min !== undefined && next < min)) {
      setDraft(shown);
      return;
    }
    if (next === original) onChange(null);
    else if (next !== value) onChange(next);
  };
  return (
    <Tooltip
      title={
        overridden
          ? `Simulated: your real ${unit} is ${fmt(original)}. Undo or clear the field to restore it.`
          : `Change to simulate another ${unit} (e.g. after an upgrade).`
      }
    >
      <TextField
        size="small"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        color={overridden ? "warning" : undefined}
        focused={overridden || undefined}
        slotProps={{
          htmlInput: {
            "aria-label": ariaLabel,
            inputMode: "decimal",
            style: { textAlign: "right" },
          },
          input: overridden
            ? {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      aria-label={`Restore ${ariaLabel}`}
                      onClick={() => onChange(null)}
                      edge="end"
                    >
                      <Undo fontSize="inherit" />
                    </IconButton>
                  </InputAdornment>
                ),
              }
            : undefined,
        }}
        sx={{
          width: overridden ? 140 : 110,
          "& .MuiInputBase-root": overridden
            ? { bgcolor: "rgba(237, 108, 2, 0.12)" }
            : undefined,
        }}
      />
    </Tooltip>
  );
}
