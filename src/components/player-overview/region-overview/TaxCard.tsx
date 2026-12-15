import OreEstimateWarning, {
  isEstimatedOre,
} from "@/components/planning/output/OreEstimateWarning";
import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import { ResourceWithDEC } from "@/types/productionInfo";
import { formatCompactNumber } from "@/lib/formatters";
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Divider,
  Typography,
} from "@mui/material";
import React from "react";

export type TaxData = {
  region_uid: string;
  tract_number: number;
  type: string;
  capture_rate: number;
  resources: {
    token: string;
    total_rewards_per_hour: number;
    total_tax: number;
    captured: number;
    dec: number;
  }[];
};

type Props = {
  data: TaxData;
};

export const TaxCard: React.FC<Props> = ({ data }) => {
  const columns = data.resources.length + 1; // +1 for label column
  // The individual ores are an estimate (minimum-case split per plot).
  const oreRows: ResourceWithDEC[] = data.resources
    .filter((res) => isEstimatedOre(res.token.toUpperCase()) && res.captured)
    .map((res) => ({
      resource: res.token.toUpperCase() as ResourceWithDEC["resource"],
      amount: res.captured,
      buyPriceDEC: 0,
      sellPriceDEC: 0,
    }));

  return (
    // Sized to its columns, never wider than the screen: narrower screens
    // scroll the table horizontally.
    <Box sx={{ maxWidth: "100%", minWidth: 0 }}>
      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Box display="flex" alignItems="center" gap={0.5} mb={1}>
            <Typography variant="h6">
              Tax Region: {data.region_uid} (Tract:{data.tract_number})
            </Typography>
            {oreRows.length > 0 && (
              <OreEstimateWarning
                rows={oreRows}
                rowsTitle="Captured ore (minimum case, per hour)"
              />
            )}
          </Box>
          <Typography variant="body1" gutterBottom>
            {data.type}
          </Typography>

          <Box
            display="grid"
            gridTemplateColumns={`160px repeat(${data.resources.length}, minmax(70px, 1fr))`}
            sx={{ overflowX: "auto", pb: 1 }}
            gap={1}
            alignItems="center"
          >
            {/* Header Row */}
            <Box />
            {data.resources.map((res, idx) => (
              <Box textAlign="center" key={idx}>
                <Avatar
                  src={resourceIconSrc(res.token.toUpperCase())}
                  sx={{ width: 25, height: 25, mx: "auto", mb: 0.5 }}
                />
                <Typography variant="caption">
                  {res.token.toLowerCase()}
                </Typography>
              </Box>
            ))}

            {/* Total rewards per hour collect by all players */}
            <Typography>Produce /hr</Typography>
            {data.resources.map((res, idx) => (
              <Typography key={idx} align="center">
                {formatCompactNumber(res.total_rewards_per_hour, {
                  maximumFractionDigits: 2,
                })}
              </Typography>
            ))}
            <Divider sx={{ gridColumn: `1 / span ${columns}`, my: 1 }} />

            {/* Total tax payed by the players */}
            <Typography>Tax (10%)</Typography>
            {data.resources.map((res, idx) => (
              <Typography key={idx} align="center">
                {formatCompactNumber(res.total_tax ?? 0, {
                  maximumFractionDigits: 2,
                })}
              </Typography>
            ))}
            <Divider sx={{ gridColumn: `1 / span ${columns}`, my: 1 }} />

            {/* Total Tax captured */}
            <Typography>
              Captured ({(data.capture_rate * 100).toFixed(1)}%)
            </Typography>
            {data.resources.map((res, idx) => (
              <Typography key={idx} align="center">
                {formatCompactNumber(res.captured ?? 0, {
                  maximumFractionDigits: 2,
                })}
              </Typography>
            ))}
            <Divider sx={{ gridColumn: `1 / span ${columns}`, my: 1 }} />

            {/* Tax captured Valued in DEC*/}
            <Typography>Captured Tax (DEC)</Typography>
            {data.resources.map((res, idx) => (
              <Typography key={idx} align="center">
                {formatCompactNumber(res.dec ?? 0, {
                  maximumFractionDigits: 2,
                })}
              </Typography>
            ))}
            <Divider sx={{ gridColumn: `1 / span ${columns}`, my: 1 }} />
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};
