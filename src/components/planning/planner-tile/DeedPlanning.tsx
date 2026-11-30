"use client";

import CloseIcon from "@mui/icons-material/Close";
import {
  Card,
  CardContent,
  Divider,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";

import { LowestMarketData } from "@/types/planner/market/market";
import { Prices, SplPriceData } from "@/types/price";
import { PlannerProductionInfo } from "@/types/productionInfo";
import { RegionTax } from "@/types/regionTax";
import { SplCardDetails } from "@/types/splCardDetails";
import { useCallback } from "react";
import Planner from "./Planner";

export type Props = {
  index: number;
  cardDetails: SplCardDetails[];
  prices: Prices;
  tokenPriceData: SplPriceData | null;
  spsRatio: number;
  regionTax: RegionTax[] | null;
  marketData: LowestMarketData | null;
  onChange: (index: number, info: PlannerProductionInfo | null) => void;
  onDelete?: (index: number) => void;
  deletable?: boolean;
  importPlotId?: number;
};

export function DeedPlanning({
  index,
  cardDetails,
  prices,
  tokenPriceData,
  spsRatio,
  regionTax,
  marketData,
  onChange,
  onDelete,
  deletable,
  importPlotId,
}: Props) {
  const emitPlanChange = useCallback(
    (info: PlannerProductionInfo | null) => onChange(index, info),
    [index, onChange]
  );

  return (
    <Card
      variant="outlined"
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        borderRadius: 2,
        position: "relative",
      }}
    >
      {/* Show red cross only if deletable */}
      {deletable && onDelete && (
        <IconButton
          aria-label="delete"
          onClick={() => onDelete(index)}
          sx={{
            position: "absolute",
            top: 4,
            right: 4,
            color: "error.main",
          }}
        >
          <CloseIcon />
        </IconButton>
      )}

      <CardContent sx={{ flexGrow: 1 }}>
        {/* <Planner /> */}
        <Stack spacing={1}>
          <Typography variant="subtitle1">
            Deed Planning #{index + 1}
          </Typography>
          <Divider />
          <Planner
            cardDetails={cardDetails}
            prices={prices}
            tokenPriceData={tokenPriceData}
            spsRatio={spsRatio}
            regionTax={regionTax}
            marketData={marketData}
            onPlanChange={emitPlanChange}
            importPlotId={importPlotId}
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
