"use client";

import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import TaxSimulationWarning from "@/components/planning/output/TaxSimulationWarning";
import { formatCompactNumber } from "@/lib/formatters";
import { resourceRank } from "@/lib/shared/resourceGroups";
import { TAX_RATE } from "@/lib/shared/statics";
import { PlannerProductionInfo } from "@/types/productionInfo";
import { Box, Paper, Tooltip, Typography } from "@mui/material";
import Image from "next/image";
import OreEstimateWarning, {
  isEstimatedOre,
} from "../output/OreEstimateWarning";
import SPSWarning from "../output/SPSWarning";

type ResultProps = { items: PlannerProductionInfo[] };

const TAX_CAPTION = `Worksite production is shown after the ${TAX_RATE * 100}% region tax.`;

/** Every resource the plans produce or consume, GRAIN always first. */
export function simulationResources(
  consumed: Record<string, number>,
  produced: Record<string, number>
): string[] {
  const symbols = new Set(["GRAIN"]);
  for (const map of [consumed, produced])
    for (const [symbol, amount] of Object.entries(map))
      if (amount !== 0) symbols.add(symbol);
  return [...symbols].sort(
    (a, b) => resourceRank(a) - resourceRank(b) || a.localeCompare(b)
  );
}

export function SimulationResult({ items }: ResultProps) {
  const consumed: Record<string, number> = {};
  const produced: Record<string, number> = {};
  const add = (map: Record<string, number>, symbol: string, amount = 0) => {
    map[symbol] = (map[symbol] ?? 0) + amount;
  };

  const containsTax = items.some((p) => p.resource === "TAX");

  for (const it of items) {
    // Keep / castle grain is a flat fee per collection, not an hourly cost.
    if (it.resource !== "TAX")
      for (const c of it.consume ?? []) add(consumed, c.resource, c.amount);
    for (const p of it.produce ?? []) add(produced, p.resource, p.amount);
  }

  const resources = simulationResources(consumed, produced);
  const oreRows = resources.filter(isEstimatedOre).map((resource) => ({
    resource: resource as PlannerProductionInfo["resource"],
    amount: produced[resource] ?? 0,
    buyPriceDEC: 0,
    sellPriceDEC: 0,
  }));
  const oreWarning = (
    <OreEstimateWarning
      rows={oreRows}
      rowsTitle="All planned plots (minimum case, per hour)"
    />
  );
  const net = (r: string) => (produced[r] ?? 0) - (consumed[r] ?? 0);
  const totalNetDEC = items.reduce((acc, it) => acc + (it.netDEC ?? 0), 0);

  const minColumnWidth = 80;
  const gridTemplate = `140px repeat(${resources.length}, minmax(${minColumnWidth}px, 1fr))`;
  const netColor = (v: number) =>
    v > 0 ? "success.main" : v < 0 ? "error.main" : "text.primary";

  return (
    <Paper sx={{ maxWidth: 800 }}>
      <Typography m={2} mb={0} variant="h4">
        Production Simulation
      </Typography>
      <Typography mx={2} variant="caption" color="text.secondary">
        {TAX_CAPTION}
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
          {resources.map((res) => (
            <Box key={res} display="flex" alignItems="center" gap={0.25}>
              <Tooltip title={res}>
                <Image
                  src={resourceIconUrl(res)}
                  alt={res}
                  width={25}
                  height={25}
                  style={{ display: "block" }}
                />
              </Tooltip>
              {isEstimatedOre(res) && oreWarning}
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
            <Box>
              <Typography fontWeight={key === "net" ? 700 : 500}>
                {label}
              </Typography>
              {key === "produced" && (
                <Typography variant="caption" color="text.secondary">
                  (incl. tax)
                </Typography>
              )}
            </Box>

            {resources.map((res) => {
              const n = net(res);
              const value =
                key === "consumed"
                  ? (consumed[res] ?? 0)
                  : key === "produced"
                    ? (produced[res] ?? 0)
                    : n;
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

      <Box display="flex" alignItems="center" m={2} gap={0.5}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          Total Net DEC:&nbsp;
          <Box component="span" sx={{ color: netColor(totalNetDEC) }}>
            {formatCompactNumber(totalNetDEC, { maximumFractionDigits: 2 })}
          </Box>
        </Typography>
        <Image
          src={resourceIconUrl("DEC")}
          alt={"DEC"}
          width={35}
          height={35}
          style={{ display: "block" }}
        />
        <Typography variant="caption" color="text.secondary">
          (incl. tax)
        </Typography>
        {oreRows.length > 0 && oreWarning}
      </Box>
    </Paper>
  );
}
