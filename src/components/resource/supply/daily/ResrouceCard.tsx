"use client";

import { formatCompactNumber } from "@/lib/formatters";
import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Tooltip,
  Typography,
} from "@mui/material";
import { ResourceSupplyRow } from "@/types/resourceSupplyOverview";

type Props = {
  resourceName: string;
  row: ResourceSupplyRow;
};

const fmt = (value: number | null) =>
  value === null
    ? "N/A"
    : formatCompactNumber(value, { maximumFractionDigits: 2 });

export function ResourceCard({ resourceName, row }: Props) {
  const {
    supply,
    trade_hub_supply,
    total_supply,
    daily_production,
    worksite_consume,
    consumes,
    net_change,
    implied_consume_7d,
    other_consume_7d,
    days_7d,
  } = row;

  const iconUrl = resourceIconSrc(resourceName);
  const flows = row.kind === "worksite" || row.kind === "ore_group";
  const avgLabel = days_7d > 0 && days_7d < 7 ? `${days_7d}d avg` : "7d avg";

  const lines: { label: string; value: number | null; help: string }[] = [
    {
      label: "Net change (24h)",
      value: net_change,
      help: "Measured: today's total supply minus yesterday's.",
    },
    ...(flows
      ? [
          {
            label: "Produced daily",
            value: daily_production,
            help: "Estimate: worksite output per hour × 24.",
          },
          {
            label: "Consumed by worksites",
            value: worksite_consume,
            help: "Estimate: what worksites need per day to run.",
          },
          {
            label: `Total consumption (${avgLabel})`,
            value: implied_consume_7d,
            help: "Derived: yesterday's supply + production − today's supply. Includes worksites, buildings and worker orders.",
          },
          {
            label: `Other consumption (${avgLabel})`,
            value: other_consume_7d,
            help: "Total consumption minus worksite consumption: mostly buildings and worker orders.",
          },
        ]
      : []),
  ];

  return (
    <Card variant="outlined" sx={{ minWidth: 250 }}>
      <CardContent>
        <Box display="flex" alignItems="center" mb={2}>
          <Avatar
            src={iconUrl}
            alt={resourceName}
            sx={{ width: 35, height: 35, mr: 1 }}
          />
          <Typography variant="h6">{resourceName}</Typography>
        </Box>

        <Box mb={1}>
          <Box display="flex" justifyContent="space-between" mb={0.5}>
            <Typography variant="body2">
              <strong>Total Supply</strong>
            </Typography>
            <Typography
              variant="body2"
              sx={{
                fontFamily: "monospace",
                fontWeight: "bold",
                color: "success.main",
              }}
            >
              {fmt(total_supply)}
            </Typography>
          </Box>
          <Typography variant="caption" color="text.secondary">
            (regions: {fmt(supply)}, hub: {fmt(trade_hub_supply)})
          </Typography>
        </Box>

        {lines.map(({ label, value, help }) => (
          <Box
            key={label}
            display="flex"
            justifyContent="space-between"
            alignItems="center"
            mb={0.5}
            gap={2}
          >
            <Box display="flex" alignItems="center">
              <Tooltip title={help}>
                <Typography variant="body2">{label}:</Typography>
              </Tooltip>
              {label === "Produced daily" && resourceName === "SPS" && (
                <Tooltip title="Due to the complexity of the SPS reward pool, this value is an estimate and may vary at the actual time of harvest.">
                  <WarningAmberIcon
                    fontSize="small"
                    sx={{ ml: 0.5, color: "warning.main", height: 15 }}
                  />
                </Tooltip>
              )}
            </Box>

            <Typography
              variant="body2"
              sx={{
                fontFamily: "monospace",
                fontWeight: "bold",
                color:
                  value !== null && value < 0 ? "error.main" : "success.main",
              }}
            >
              {fmt(value)}
            </Typography>
          </Box>
        ))}

        {Object.keys(consumes).length > 0 && (
          <Box mt={2}>
            <Typography variant="subtitle2">Its worksites consume:</Typography>
            {Object.entries(consumes).map(([res, val]) =>
              val > 0 ? (
                <Box
                  key={res}
                  display="flex"
                  justifyContent="space-between"
                  alignItems="center"
                  ml={1}
                  mt={0.5}
                >
                  <Box display="flex" alignItems="center">
                    {resourceIconSrc(res) && (
                      <Box
                        component="img"
                        src={resourceIconSrc(res)}
                        alt={res}
                        sx={{ width: 16, height: 16, objectFit: "contain" }}
                      />
                    )}
                    <Typography variant="body2" ml={1}>
                      {res}:
                    </Typography>
                  </Box>
                  <Typography
                    variant="body2"
                    sx={{
                      fontFamily: "monospace",
                      fontWeight: "bold",
                      color: "success.main",
                    }}
                  >
                    {formatCompactNumber(Number(val), {
                      maximumFractionDigits: 2,
                    })}
                  </Typography>
                </Box>
              ) : null
            )}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
