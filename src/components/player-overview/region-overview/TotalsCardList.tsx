import { Resource } from "@/constants/resource/resource";
import { ORE_RESOURCES, ACCOUNTING_RESOURCES } from "@/lib/shared/statics";
import { RegionTotals } from "@/types/resource";
import Box from "@mui/material/Box";
import React from "react";
import { RegionCard } from "./RegionCard";

type Props = {
  regionTotals: RegionTotals;
};

const TotalsCardList: React.FC<Props> = ({ regionTotals }) => {
  const totals = {
    title: "Totals Overview",
    totals: true,
    resources: ACCOUNTING_RESOURCES.map((res) => {
      // Every ore column comes from the same ore mines.
      const countKey = (ORE_RESOURCES.includes(res) ? "ORE" : res) as Resource;
      return {
        name: String(res),
        count: Number(regionTotals.resourceCounts[countKey]) || 0,
        countIsConstruction:
          Number(regionTotals.resourceCountsIsConstruction[countKey]) || 0,
        produce: Number(regionTotals.netAdjustedResource[res as Resource]) || 0,
        net: regionTotals.dec[res as Resource] ?? null,
      };
    }),
  };

  return (
    <>
      <Box display="flex" flexWrap="wrap" gap={2} justifyContent="flex-start">
        <RegionCard data={totals} />
      </Box>
    </>
  );
};

export default TotalsCardList;
