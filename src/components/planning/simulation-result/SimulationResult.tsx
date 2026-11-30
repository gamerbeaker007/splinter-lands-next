"use client";

import TaxSimulationWarning from "@/components/planning/output/TaxSimulationWarning";
import { RESOURCES } from "@/constants/resource/resource";
import { formatCompactNumber } from "@/lib/formatters";
import {
  PLANNER_PRODUCING_RESOURCES,
  RESOURCE_ICON_MAP,
} from "@/lib/shared/statics";
import { PlannerProductionInfo } from "@/types/productionInfo";
import { Box, Paper, Typography } from "@mui/material";
import Image from "next/image";
import SPSWarning from "../output/SPSWarning";

type ResultProps = { items: PlannerProductionInfo[] };

const makeZeroMap = (): Record<string, number> =>
  Object.fromEntries([...RESOURCES, "ORE"].map((r) => [r, 0]));

export function SimulationResult({ items }: ResultProps) {
  const consumed = makeZeroMap();
  const produced = makeZeroMap();

  const containsTax = items.find((p) => p.resource === "TAX") != null;

  for (const it of items) {
    for (const c of it.consume ?? []) {
      if (it.resource === "TAX") continue;
      if (c?.resource && PLANNER_PRODUCING_RESOURCES.includes(c.resource)) {
        consumed[c.resource] += c.amount ?? 0;
      }
    }

    for (const p of it.produce ?? []) {
      if (p?.resource && PLANNER_PRODUCING_RESOURCES.includes(p.resource)) {
        produced[p.resource] += p.amount ?? 0;
      }
    }
  }

  const netPerResource = makeZeroMap();
  for (const r of PLANNER_PRODUCING_RESOURCES) {
    netPerResource[r] = (produced[r] ?? 0) - (consumed[r] ?? 0);
  }

  const totalNetDEC = items.some((it) => it.netDEC === null)
    ? null
    : items.reduce((acc, it) => acc + (it.netDEC ?? 0), 0);

  const minColumnWidth = 80;
  const gridTemplate = `140px repeat(${PLANNER_PRODUCING_RESOURCES.length}, minmax(${minColumnWidth}px, 1fr))`;
  const netColor = (v: number) =>
    v > 0 ? "success.main" : v < 0 ? "error.main" : "text.primary";

  return (
    <Paper sx={{ maxWidth: 800 }}>
      <Typography m={2} variant="h4">
        Production Simulation
      </Typography>
      <Box
        maxWidth={800}
        m={2}
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
          overflowX: "auto",
        }}
      >
        {/* Header */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: gridTemplate,
            bgcolor: "action.hover",
            px: 1,
            py: 0.75,
            borderBottom: "1px solid",
            borderColor: "divider",
            gap: 1,
          }}
        >
          <Typography fontWeight={600}>Metric</Typography>
          {PLANNER_PRODUCING_RESOURCES.map((res) => (
            <Box
              key={res}
              display="flex"
              justifyContent="left"
              alignItems="left"
            >
              {res === "ORE" ? (
                <Typography fontWeight={600}>ORE</Typography>
              ) : (
                <Image
                  src={RESOURCE_ICON_MAP[res]}
                  alt={res}
                  width={25}
                  height={25}
                  style={{ display: "block" }}
                />
              )}
              {res === "SPS" && <SPSWarning />}
              {res === "GRAIN" && containsTax && <TaxSimulationWarning />}
            </Box>
          ))}
        </Box>

        {/* Body */}
        {[
          { label: "Consumed", key: "consumed" as const },
          { label: "Produced", key: "produced" as const },
          { label: "Net (P − C)", key: "net" as const },
        ].map(({ label, key }) => (
          <Box
            key={label}
            sx={{
              display: "grid",
              gridTemplateColumns: gridTemplate,
              px: 1,
              py: 0.75,
              borderBottom: "1px solid",
              borderColor: "divider",
              "&:last-of-type": { borderBottom: "none" },
              gap: 1,
            }}
          >
            <Typography fontWeight={key === "net" ? 700 : 500}>
              {label}
            </Typography>

            {PLANNER_PRODUCING_RESOURCES.map((res) => {
              const r = res;
              const c = consumed[r] ?? 0;
              const p = produced[r] ?? 0;
              const n = netPerResource[r] ?? 0;
              const value = key === "consumed" ? c : key === "produced" ? p : n;
              return (
                <Box
                  key={res}
                  sx={
                    key === "net"
                      ? {
                          color: netColor(n),
                          fontWeight: 700,
                          textAlign: "left",
                        }
                      : { textAlign: "left" }
                  }
                >
                  {formatCompactNumber(value, { maximumFractionDigits: 2 })}
                </Box>
              );
            })}
          </Box>
        ))}
      </Box>

      <Box display="flex" alignItems="center" m={2}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          Total Net DEC:&nbsp;
          <Box
            component="span"
            sx={{
              color:
                totalNetDEC === null ? "text.secondary" : netColor(totalNetDEC),
            }}
          >
            {totalNetDEC === null
              ? "Unavailable (ore mix varies)"
              : formatCompactNumber(totalNetDEC, { maximumFractionDigits: 2 })}
          </Box>
        </Typography>
        <Image
          src={RESOURCE_ICON_MAP["DEC"]}
          alt={"DEC"}
          width={35}
          height={35}
          style={{ display: "block" }}
        />
      </Box>
    </Paper>
  );
}
