"use client";

import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Typography,
} from "@mui/material";

const ITEMS: [string, string][] = [
  [
    "Total supply",
    "Measured once a day: all resources in regions plus the trade hub pools, as reported by Splinterlands.",
  ],
  [
    "Net change",
    "Measured: today's total supply minus yesterday's. This is the most reliable number on the page.",
  ],
  [
    "Produced daily",
    "Estimate: the hourly output of all worksites at the daily snapshot × 24. Resources only enter the supply once they are harvested.",
  ],
  [
    "Consumed by worksites",
    "Estimate: what all worksites need per day to run (grain, and the SPS recipe).",
  ],
  [
    "Total consumption",
    "Derived: yesterday's supply + production − today's supply. It covers everything that left the supply: worksites, building construction, worker orders and anything else. Harvest timing makes single days jump (or even go negative), so a 7-day average is shown.",
  ],
  [
    "Other consumption",
    "Total consumption (7-day average) minus worksite consumption over the same days: mostly buildings and worker orders.",
  ],
  [
    "Ores",
    "Mines produce a random mix of ores, so production and consumption are shown for ORE as a whole. The individual ores (IRON, TIN, COPPER…) show supply and net change only.",
  ],
  [
    "Refined goods, AURA, RESEARCH",
    "Their production is not tracked, so only supply and net change are shown.",
  ],
];

export function SupplyMethodInfo() {
  return (
    <Accordion disableGutters variant="outlined" sx={{ mb: 3 }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Box display="flex" alignItems="center" gap={1}>
          <InfoOutlinedIcon fontSize="small" color="info" />
          <Typography variant="subtitle1">
            How these numbers are built
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        <Box component="dl" sx={{ m: 0 }}>
          {ITEMS.map(([term, text]) => (
            <Box key={term} mb={1}>
              <Typography component="dt" variant="body2" fontWeight="bold">
                {term}
              </Typography>
              <Typography
                component="dd"
                variant="body2"
                color="text.secondary"
                sx={{ m: 0 }}
              >
                {text}
              </Typography>
            </Box>
          ))}
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}
