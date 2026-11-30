import { Resource } from "@/constants/resource/resource";
import { ACCOUNTING_RESOURCES } from "@/lib/shared/statics";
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
    resources: ACCOUNTING_RESOURCES.map((res) => ({
      name: String(res),
      count: Number(region.countPlots[res as Resource]) || 0,
      countIsConstruction:
        Number(region.countIsConstruction[res as Resource]) || 0,
      produce: Number(region.production[res as Resource]) || 0,
      consume: Number(region.consumption[res as Resource]) || 0,
      net: Number(region.netAdjustedResource[res as Resource]) || 0,
    })),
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
