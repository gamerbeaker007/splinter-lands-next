"use client";

import { formatNumber } from "@/lib/formatters";
import { roundQty } from "@/lib/shared/buildings/work-order-estimate";
import type { UpgradePlan } from "@/lib/shared/buildings/upgrade-plan";
import { ExpandMore } from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import ResourceName from "./ResourceName";

interface Props {
  plan: UpgradePlan;
  /** Regions (summed) + wallet, read from SPL; null when it couldn't be read. */
  held: Record<string, number> | null;
  /** Withdrawable from liquidity pools (out of the 30-day lock); null when unread. */
  pools: Record<string, number> | null;
  overrides: Record<string, number>;
  onChange: (overrides: Record<string, number>) => void;
}

/**
 * What the player holds of everything the plan uses. Read from SPL (all
 * regions summed, wallet items, and pool liquidity past its 30-day lock), and
 * editable: an entered amount replaces the read total, e.g. to plan with
 * resources still to be bought or transferred.
 */
export default function InventoryEditor({
  plan,
  held,
  pools,
  overrides,
  onChange,
}: Props) {
  const lines = [...plan.crafted, ...plan.base];
  const edited = Object.keys(overrides).length;
  const read = held !== null || pools !== null;
  const total = (name: string) => (held?.[name] ?? 0) + (pools?.[name] ?? 0);

  return (
    <Accordion variant="outlined" disableGutters>
      <AccordionSummary expandIcon={<ExpandMore />}>
        <Typography fontWeight="bold">Inventory</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ ml: 2 }}>
          {read
            ? "Read from your regions (all summed), wallet and unlocked pool liquidity"
            : "Could not be read: enter your amounts"}
          {edited > 0 ? ` · ${edited} edited` : ""}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          An amount you enter replaces the one read from Splinterlands for this
          plan. Resources in other regions need a transfer (5% transport fee)
          before a work order or construction can use them. Pool liquidity
          counts only the part out of the 30-day lock (no 10% withdrawal
          penalty), resource and DEC; withdraw it first.
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Resource</TableCell>
              <TableCell align="right">Needed</TableCell>
              <TableCell align="right">Regions + wallet</TableCell>
              <TableCell align="right">In pools (unlocked)</TableCell>
              <TableCell align="right" width={180}>
                Use instead
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.map(({ name, required }) => (
              <TableRow key={name}>
                <TableCell>
                  <ResourceName name={name} />
                </TableCell>
                <TableCell align="right">{formatNumber(required)}</TableCell>
                <TableCell align="right">
                  {held ? formatNumber(held[name] ?? 0) : "—"}
                </TableCell>
                <TableCell align="right">
                  {pools ? formatNumber(pools[name] ?? 0) : "—"}
                </TableCell>
                <TableCell align="right">
                  <TextField
                    size="small"
                    type="number"
                    value={overrides[name] ?? ""}
                    placeholder={String(roundQty(total(name)))}
                    onChange={(event) => {
                      const rest = Object.fromEntries(
                        Object.entries(overrides).filter(
                          ([key]) => key !== name
                        )
                      );
                      const value = Number(event.target.value);
                      onChange(
                        event.target.value === "" || !(value >= 0)
                          ? rest
                          : { ...rest, [name]: value }
                      );
                    }}
                    slotProps={{ htmlInput: { min: 0, step: "any" } }}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {edited > 0 && (
          <Button size="small" sx={{ mt: 1 }} onClick={() => onChange({})}>
            Use the amounts read from Splinterlands
          </Button>
        )}
      </AccordionDetails>
    </Accordion>
  );
}
