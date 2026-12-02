import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Divider,
  Tooltip,
  Typography,
} from "@mui/material";
import React from "react";

export type RegionData = {
  title: string;
  totals?: boolean | null;
  resources: {
    name: string;
    count: number;
    countIsConstruction?: number | null;
    produce: number;
    consume?: number | null;
    net: number | null;
  }[];
};

type Props = {
  data: RegionData;
};

export const RegionCard: React.FC<Props> = ({ data }) => {
  const columns = data.resources.length + 1; // +1 for label column

  const formatValue = (val: number) => val.toFixed(2);
  const getColor = (value: number) =>
    value > 0 ? "green" : value < 0 ? "red" : "gray";

  return (
    <Box sx={{ width: "600px", flexShrink: 0 }}>
      <Card variant="outlined" sx={{ width: "100%", mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            {data.title}
          </Typography>

          <Box
            display="grid"
            gridTemplateColumns={`140px repeat(${data.resources.length}, minmax(70px, 1fr))`}
            minWidth={0} // allow children to shrink if needed
            overflow="auto"
            gap={1}
            alignItems="center"
          >
            {/* Header Row */}
            <Box />
            {data.resources.map((res, idx) => (
              <Box textAlign="center" key={idx}>
                <Avatar
                  src={resourceIconSrc(res.name)}
                  sx={{ width: 25, height: 25, mx: "auto", mb: 0.5 }}
                />
                <Typography variant="caption">
                  {res.name}
                  <br />
                  {res.countIsConstruction ? (
                    <Tooltip
                      title={`${res.count - (res.countIsConstruction ?? 0)} active plots / ${res.countIsConstruction} under construction`}
                      arrow
                    >
                      <span>
                        ({res.count - (res.countIsConstruction ?? 0)}/
                        {res.countIsConstruction})
                      </span>
                    </Tooltip>
                  ) : (
                    `(${res.count})`
                  )}
                </Typography>
              </Box>
            ))}

            {/* Produce Row */}
            <Typography>{data.totals ? "Total Net" : "Produce"}</Typography>
            {data.resources.map((res, idx) => (
              <Typography
                key={idx}
                align="center"
                sx={{ color: getColor(res.produce) }}
              >
                {formatValue(res.produce)}
              </Typography>
            ))}
            <Divider sx={{ gridColumn: `1 / span ${columns}`, my: 1 }} />

            {data.totals ? null : (
              <>
                {/* Cost Row */}
                <Typography>Consume</Typography>
                {data.resources.map((res, idx) => (
                  <Typography
                    key={idx}
                    align="center"
                    sx={{ color: getColor(res.consume ?? 0) }}
                  >
                    {formatValue(res.consume ?? 0)}
                  </Typography>
                ))}
                <Divider sx={{ gridColumn: `1 / span ${columns}`, my: 1 }} />
              </>
            )}

            {/* Total Row */}
            <Typography>{data.totals ? "Total net (DEC)" : "Total"}</Typography>
            {data.resources.map((res, idx) => (
              <Typography
                key={idx}
                align="center"
                sx={{
                  color:
                    res.net === null ? "text.secondary" : getColor(res.net),
                }}
              >
                {res.net === null ? "Unavailable" : formatValue(res.net)}
              </Typography>
            ))}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};
