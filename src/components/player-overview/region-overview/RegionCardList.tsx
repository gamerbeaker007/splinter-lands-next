import { Resource } from "@/constants/resource/resource";
import { ORE_RESOURCES, ACCOUNTING_RESOURCES } from "@/lib/shared/statics";
import { RegionSummary } from "@/types/resource";
import { Box } from "@mui/material";
import React from "react";
import { RegionCard, RegionData } from "./RegionCard";

type Props = {
  data: RegionSummary[];
};

const RegionCardList: React.FC<Props> = ({ data }) => {
  const regionList: RegionData[] = data.map((region) => ({
    title: `Region: ${String(region.region_uid)}`,
    resources: ACCOUNTING_RESOURCES.map((res) => {
      // Every ore column comes from the same ore mines.
      const countKey = (ORE_RESOURCES.includes(res) ? "ORE" : res) as Resource;
      return {
        name: String(res),
        count: Number(region.countPlots[countKey]) || 0,
        countIsConstruction: Number(region.countIsConstruction[countKey]) || 0,
        produce: Number(region.production[res as Resource]) || 0,
        consume: Number(region.consumption[res as Resource]) || 0,
        net: Number(region.netAdjustedResource[res as Resource]) || 0,
      };
    }),
  }));

  return (
    <>
      <Box display="flex" flexWrap="wrap" gap={2} justifyContent="flex-start">
        {regionList.map((region, idx) => (
          <RegionCard key={idx} data={region} />
        ))}
      </Box>
    </>
  );
};

export default RegionCardList;
