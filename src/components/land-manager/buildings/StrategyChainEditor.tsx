"use client";

import { ChevronRight as ChevronRightIcon } from "@mui/icons-material";
import { Box, Chip, Stack, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Fragment, useState } from "react";

export interface StrategyChain<T extends string> {
  /** Every strategy, in display order (enabled and disabled mixed). */
  order: T[];
  /** The enabled ones; the plan uses `order` filtered by this. */
  enabled: T[];
}

/** The strategies a chain runs, in its order. */
export function chainStrategies<T extends string>(
  chain: StrategyChain<T>
): T[] {
  return chain.order.filter((s) => chain.enabled.includes(s));
}

/** A chain from the saved strategies: enabled first, then the rest. */
export function chainFromStrategies<T extends string>(
  all: T[],
  strategies: T[]
): StrategyChain<T> {
  return {
    order: [...strategies, ...all.filter((s) => !strategies.includes(s))],
    enabled: [...strategies],
  };
}

interface Props<T extends string> {
  chain: StrategyChain<T>;
  /** Short chip text per strategy. */
  shortLabels: Record<T, string>;
  /** Longer explanation, shown on hover. */
  labels: Record<T, string>;
  disabled?: boolean;
  onChange: (chain: StrategyChain<T>) => void;
}

/**
 * Inline strategy chain: "1. Pool → 2. Transfer → Swap (off) → …".
 * Click a chip to switch it on or off, drag it to change the order.
 */
export default function StrategyChainEditor<T extends string>({
  chain,
  shortLabels,
  labels,
  disabled = false,
  onChange,
}: Props<T>) {
  const [dragging, setDragging] = useState<T | null>(null);
  const [over, setOver] = useState<T | null>(null);

  const toggle = (s: T) =>
    onChange({
      ...chain,
      enabled: chain.enabled.includes(s)
        ? chain.enabled.filter((e) => e !== s)
        : [...chain.enabled, s],
    });

  const moveBefore = (moved: T, target: T) => {
    if (moved === target) return;
    const without = chain.order.filter((s) => s !== moved);
    const from = chain.order.indexOf(moved);
    const to = chain.order.indexOf(target);
    // Dropping on a later chip places it after that chip, on an earlier one
    // before it, so every position can be reached.
    const at = without.indexOf(target) + (from < to ? 1 : 0);
    onChange({
      ...chain,
      order: [...without.slice(0, at), moved, ...without.slice(at)],
    });
  };

  const enabledOrder = chainStrategies(chain);
  return (
    <Stack direction="row" alignItems="center" flexWrap="wrap" rowGap={0.75}>
      {chain.order.map((s, index) => {
        const enabled = chain.enabled.includes(s);
        const rank = enabledOrder.indexOf(s) + 1;
        return (
          <Fragment key={s}>
            {index > 0 && (
              <ChevronRightIcon
                fontSize="small"
                sx={{ color: "text.disabled", mx: 0.25 }}
              />
            )}
            <Tooltip
              title={`${labels[s]} — ${enabled ? "used" : "not used"}. Click to ${enabled ? "disable" : "enable"}, drag to reorder.`}
            >
              <Chip
                size="small"
                clickable={!disabled}
                disabled={disabled}
                draggable={!disabled}
                onClick={() => toggle(s)}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", s);
                  setDragging(s);
                }}
                onDragOver={(event) => {
                  if (!dragging) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setOver(s);
                }}
                onDragLeave={() => setOver((cur) => (cur === s ? null : cur))}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragging) moveBefore(dragging, s);
                  setDragging(null);
                  setOver(null);
                }}
                onDragEnd={() => {
                  setDragging(null);
                  setOver(null);
                }}
                color={enabled ? "primary" : "default"}
                variant={enabled ? "filled" : "outlined"}
                label={
                  <Box
                    component="span"
                    sx={{
                      textDecoration: enabled ? "none" : "line-through",
                    }}
                  >
                    {enabled ? `${rank}. ` : ""}
                    {shortLabels[s]}
                    {enabled ? "" : " (off)"}
                  </Box>
                }
                sx={(theme) => ({
                  cursor: disabled ? undefined : "grab",
                  opacity: dragging === s ? 0.4 : enabled ? 1 : 0.7,
                  outline:
                    over === s && dragging !== s
                      ? `2px dashed ${theme.palette.primary.main}`
                      : "none",
                  outlineOffset: 2,
                  backgroundColor: enabled
                    ? undefined
                    : alpha(theme.palette.text.disabled, 0.04),
                })}
              />
            </Tooltip>
          </Fragment>
        );
      })}
      {chain.enabled.length === 0 && (
        <Typography variant="caption" color="error" sx={{ ml: 1 }}>
          No strategy enabled
        </Typography>
      )}
    </Stack>
  );
}
