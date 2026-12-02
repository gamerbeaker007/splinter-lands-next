"use client";

import { renderResourceIcon } from "@/components/ui/resource/Resource";
import { Resource } from "@/constants/resource/resource";
import { formatCompactNumber } from "@/lib/formatters";
import { ActionPreviewAmount, ActionPreviewRow } from "@/types/actionPreview";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { alpha, Box, Divider, Stack, Tooltip, Typography } from "@mui/material";

/**
 * What a plan adds up to, one row per strategy.
 *
 * Purely presentational: the rows are produced by the action's own planner
 * (see `actionPreviewRows`), so this can only show what the plan below it
 * actually does. Spend is red and negative, receive is green and positive —
 * the same reading in every action, so DEC that funds a purchase looks like a
 * cost and DEC a pool withdrawal hands back looks like income.
 */
interface Props {
  rows: ActionPreviewRow[];
  /** Shown when the plan turned out to do nothing. */
  emptyText?: string;
}

/** Width of the strategy-name column, so every row's amounts line up. */
const LABEL_WIDTH = 140;

const FONT_SIZE = 14;
const ICON_SIZE = 50;
const ESTIMATE_ICON_SIZE = 28;

/**
 * One amount as an icon with its number underneath.
 *
 * The tint does the reading: a block of red tiles is what this strategy costs,
 * a block of green is what it returns. The symbol itself is left to the icon —
 * spelling it out again would cost the width that makes the tiles scannable —
 * so the name lives in the tooltip.
 */
function AmountTile({
  amount,
  spent,
  iconSize = ICON_SIZE,
}: {
  amount: ActionPreviewAmount;
  spent: boolean;
  iconSize?: number;
}) {
  const color = spent ? "error.main" : "success.main";
  const palette = spent ? "error" : "success";
  return (
    <Tooltip title={amount.symbol}>
      <Stack
        alignItems="center"
        gap={0.25}
        sx={{
          minWidth: iconSize < ICON_SIZE ? 56 : 80,
          px: 0.75,
          py: 0.5,
          borderRadius: 1,
          bgcolor: (theme) => alpha(theme.palette[palette].main, 0.1),
        }}
      >
        {renderResourceIcon(amount.symbol as Resource, iconSize)}
        <Typography
          variant="body2"
          fontSize={FONT_SIZE}
          fontWeight={700}
          sx={{ color, lineHeight: 1.2, whiteSpace: "nowrap" }}
        >
          {spent ? "−" : "+"}
          {formatCompactNumber(amount.amount)}
        </Typography>
      </Stack>
    </Tooltip>
  );
}

/**
 * Tiles of one side. Estimated amounts (the mixed-ore split) sit in their own
 * small dashed group so they never read as exact.
 */
function AmountTiles({
  amounts,
  spent,
  note,
}: {
  amounts: ActionPreviewAmount[];
  spent: boolean;
  note?: string;
}) {
  const exact = amounts.filter((a) => !a.estimate);
  const estimated = amounts.filter((a) => a.estimate);
  return (
    <>
      {exact.map((a) => (
        <AmountTile key={a.symbol} amount={a} spent={spent} />
      ))}
      {estimated.length > 0 && (
        <Tooltip title={note ?? "Estimate"}>
          <Stack
            gap={0.25}
            sx={{
              border: 1,
              borderStyle: "dashed",
              borderColor: "divider",
              borderRadius: 1,
              p: 0.5,
            }}
          >
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ lineHeight: 1, pl: 0.5 }}
            >
              ≈ estimate
            </Typography>
            <Stack direction="row" gap={0.5} flexWrap="wrap">
              {estimated.map((a) => (
                <AmountTile
                  key={a.symbol}
                  amount={a}
                  spent={spent}
                  iconSize={ESTIMATE_ICON_SIZE}
                />
              ))}
            </Stack>
          </Stack>
        </Tooltip>
      )}
    </>
  );
}

function SummaryRow({ row }: { row: ActionPreviewRow }) {
  return (
    <Stack direction="column">
      {row.key === "deposit" && <Divider sx={{ mt: 1, mb: 1 }} />}

      <Stack
        direction="row"
        alignItems="center"
        flexWrap="wrap"
        gap={0.75}
        sx={{ py: 0.75 }}
      >
        {/* The strategy name is the row's key, not one of its values: uppercase,
              muted and in its own fixed column so it never reads as an amount. */}
        <Typography
          variant="caption"
          sx={{
            minWidth: LABEL_WIDTH,
            maxWidth: LABEL_WIDTH,
            fontSize: FONT_SIZE,
            fontWeight: 700,
            letterSpacing: 0.5,
            color: "text.secondary",
            borderColor: "divider",
            pl: 1,
          }}
        >
          {row.label}
        </Typography>

        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.5}>
          <AmountTiles amounts={row.spend} spent note={row.estimateNote} />
          {row.spend.length > 0 && row.receive.length > 0 && (
            <ArrowForwardIcon sx={{ fontSize: 20, color: "text.secondary" }} />
          )}
          <AmountTiles
            amounts={row.receive}
            spent={false}
            note={row.estimateNote}
          />
        </Stack>
      </Stack>
    </Stack>
  );
}

export default function ActionPlanSummary({ rows, emptyText }: Props) {
  if (rows.length === 0) {
    return emptyText ? (
      <Typography variant="caption" color="text.secondary">
        {emptyText}
      </Typography>
    ) : null;
  }
  const notes = [
    ...new Set(
      rows
        .filter((r) => [...r.spend, ...r.receive].some((a) => a.estimate))
        .map((r) => r.estimateNote)
        .filter((n): n is string => !!n)
    ),
  ];
  return (
    <Box>
      <Stack divider={<Divider flexItem />}>
        {rows.map((row) => (
          <SummaryRow key={row.key} row={row} />
        ))}
      </Stack>
      {notes.map((note) => (
        <Typography
          key={note}
          variant="caption"
          color="text.secondary"
          display="block"
          mt={1}
        >
          ≈ {note}
        </Typography>
      ))}
    </Box>
  );
}
