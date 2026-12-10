"use client";

import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import { splSymbolNames } from "@/lib/shared/buildings/building-data";
import { InfoItem } from "@/components/resource/trade-hub-positions/InfoItem";
import { PlayerTradeHubPosition } from "@/generated/prisma/client";
import { formatCompactNumber } from "@/lib/formatters";
import type { OwnedResources } from "@/lib/frontend/land-buildings-data";
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Divider,
  Typography,
} from "@mui/material";

type Props = {
  resource: string;
  ownedResources: OwnedResources;
  liquidityPoolInfo: PlayerTradeHubPosition[];
};

export function ResourceOverviewCard({
  resource,
  ownedResources,
  liquidityPoolInfo,
}: Props) {
  const iconUrl = resourceIconSrc(resource) || "";
  const resourceName =
    splSymbolNames[resource] ??
    (resource === "" ? "Unknown Resource" : resource);

  const totalFromOwnedResources = Object.values(ownedResources.balances).reduce(
    (sum, resources) => sum + Number(resources[resource] ?? 0),
    0
  );

  const poolMatches = liquidityPoolInfo.filter(
    (pos) => pos.token.split("-")[1] === resource
  );

  const totalFromPool = poolMatches.reduce(
    (sum, pos) => sum + pos.resource_quantity,
    0
  );
  const total = totalFromOwnedResources + totalFromPool;

  const totalDECFromPool = poolMatches.reduce(
    (sum, pos) => sum + pos.dec_quantity,
    0
  );

  const totalPercentage = poolMatches.reduce(
    (sum, pos) => sum + pos.share_percentage,
    0
  );

  return (
    <Card
      variant="outlined"
      sx={{
        position: "relative",
        width: 250,
        overflow: "hidden",
        borderRadius: "50px 0px 50px 0px",
      }}
    >
      {/* Background Icon */}
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          backgroundImage: `url(${iconUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          opacity: 0.08,
          zIndex: 0,
        }}
      />

      <CardContent sx={{ position: "relative", zIndex: 1 }}>
        <Box display="flex" alignItems="center" mb={1}>
          <Avatar
            src={iconUrl}
            alt={resourceName}
            sx={{ width: 35, height: 35, mr: 1 }}
          />
          <Typography variant="h6">{resourceName}</Typography>
        </Box>

        <InfoItem
          title="Total"
          text={formatCompactNumber(total, { maximumFractionDigits: 2 })}
          fontSize={16}
        />

        <Typography variant="caption" color="text.secondary">
          (Owned:{" "}
          {formatCompactNumber(totalFromOwnedResources, {
            maximumFractionDigits: 2,
          })}
          , Pool:{" "}
          {formatCompactNumber(totalFromPool, { maximumFractionDigits: 2 })})
        </Typography>

        <Divider sx={{ my: 1 }} />

        {ownedResources.regions.map((region) => (
          <InfoItem
            key={region.uid}
            title={`${String(region.number).padStart(3, "0")} - ${region.name}`}
            text={formatCompactNumber(
              ownedResources.balances[region.uid]?.[resource] ?? 0,
              { maximumFractionDigits: 2 }
            )}
            fontSize={14}
          />
        ))}

        {totalFromPool > 0 && (
          <>
            <Divider sx={{ my: 1 }} />

            <InfoItem
              title="LP Total"
              text={formatCompactNumber(totalFromPool, {
                maximumFractionDigits: 2,
              })}
              fontSize={16}
            />
            <InfoItem
              title="Share"
              text={`${totalPercentage.toFixed(2)}%`}
              fontSize={14}
            />
            <InfoItem
              title="DEC"
              text={formatCompactNumber(totalDECFromPool, {
                maximumFractionDigits: 2,
              })}
              fontSize={14}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
