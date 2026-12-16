"use client";

import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { InfoCreatableItem } from "@/components/player-overview/player-dashboard/InfoItemWithCraftable";
import { ResourceOverviewCard } from "@/components/player-overview/player-dashboard/ResourceOverviewCard";
import BoostTile from "@/components/region-overview/summary/BoostTile";
import DecStakeIndicator from "@/components/region-overview/summary/DECStakeIndicator";
import DeedRarityTile from "@/components/region-overview/summary/DeedRarityTile";
import DeedStats from "@/components/region-overview/summary/DeedStats";
import DeedStatusTile from "@/components/region-overview/summary/DeedStatusTile";
import DeedTypeTile from "@/components/region-overview/summary/DeedTypeTile";
import WorksiteTypeTile from "@/components/region-overview/summary/WorksiteTypeTile";
import BuildingTypeTile from "@/components/region-overview/summary/BuildingTypeTile";
import { usePlayerDashboard } from "@/hooks/usePlayerDashboard";
import { formatCompactNumber } from "@/lib/formatters";
import { usePlayer } from "@/lib/frontend/context/PlayerContext";
import {
  RESOURCE_GROUPS,
  groupResources,
  type ResourceGroupId,
} from "@/lib/shared/resourceGroups";
import { splSymbolNames } from "@/lib/shared/buildings/building-data";
import { Refresh } from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useState } from "react";
import AlertSection from "./alerts/AlertSection";
import { DeedActivitySummary } from "./DeedActivitySummary";
import { PlayerProductionOverview } from "./PlayerProductionOverview";
import type { PlayerTradeHubPosition } from "@/generated/prisma/client";
import type { SplBalance } from "@/types/spl/balance";
import type { OwnedResources } from "@/lib/frontend/land-buildings-data";

const resourceStoreGroups = groupResources([
  ...RESOURCE_GROUPS.flatMap((group) =>
    group.symbols.filter((symbol) => symbol !== "ORE")
  ),
  "RESEARCH",
  "AURA",
]);
const allStoreResources = resourceStoreGroups.flatMap((group) => group.symbols);
const BALANCE_RESOURCES = ["DEC", "VOUCHER", "CINDER"] as const;
const allResourceTotals = [...allStoreResources, ...BALANCE_RESOURCES];
const balanceResourceSet = new Set<string>(BALANCE_RESOURCES);

function getResourceTotal(
  resource: string,
  ownedResources: OwnedResources,
  liquidityPoolInfo: PlayerTradeHubPosition[],
  balances: SplBalance[]
): number {
  if (balanceResourceSet.has(resource)) {
    return Number(
      balances.find((balance) => balance.token === resource)?.balance ?? 0
    );
  }

  const ownedTotal = Object.values(ownedResources.balances).reduce(
    (total, resources) => total + Number(resources[resource] ?? 0),
    0
  );
  const poolTotal = liquidityPoolInfo.reduce(
    (total, position) =>
      position.token.split("-")[1] === resource
        ? total + Number(position.resource_quantity ?? 0)
        : total,
    0
  );
  return ownedTotal + poolTotal;
}

export default function PlayerDashboardPage() {
  const { selectedPlayer } = usePlayer();
  const [force, setForce] = useState(false);
  const [selectedResourceGroups, setSelectedResourceGroups] = useState<
    ResourceGroupId[]
  >(["base"]);
  const { playerOverview, loadingText, fetchPlayerData } =
    usePlayerDashboard(selectedPlayer);

  function refetchData() {
    setForce((prev) => !prev); // Toggle force to trigger useEffect in child components
    fetchPlayerData(true); // Pass force as true to refetch data
  }

  const storedResources = resourceStoreGroups
    .filter((group) => selectedResourceGroups.includes(group.id))
    .flatMap((group) => group.symbols);

  if (!selectedPlayer) {
    return (
      <Typography variant="body1" sx={{ mt: 2 }}>
        Please enter a username to view the dashboard.
      </Typography>
    );
  }

  return (
    <>
      {loadingText ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body1">{loadingText}</Typography>
        </Box>
      ) : (
        <>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Refresh />}
            onClick={refetchData}
          >
            Refresh Data
          </Button>
          {playerOverview && (
            <Box
              gap={2}
              display={"flex"}
              flexWrap={"wrap"}
              flexDirection={"column"}
              mt={4}
            >
              <DeedActivitySummary
                summary={playerOverview.summarizedRegionInfo}
              />
              <Typography variant="h5">Alerts</Typography>
              <AlertSection
                finishedFullAlerts={playerOverview.alerts}
                player={selectedPlayer}
                force={force}
              />
              <Typography variant={"h5"}>Resource Stores</Typography>
              <Stack spacing={1.5}>
                <ToggleButtonGroup
                  value={selectedResourceGroups}
                  onChange={(_, selected: ResourceGroupId[]) =>
                    setSelectedResourceGroups(selected)
                  }
                  aria-label="Resource groups"
                  size="small"
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    width: "fit-content",
                  }}
                >
                  {resourceStoreGroups.map((group) => (
                    <ToggleButton key={group.id} value={group.id}>
                      {group.label}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                {storedResources.length > 0 ? (
                  <Box display="flex" flexWrap="wrap" gap={2}>
                    {storedResources.map((resource) => (
                      <ResourceOverviewCard
                        key={resource}
                        resource={resource}
                        ownedResources={playerOverview.ownedResources}
                        liquidityPoolInfo={playerOverview.liquidityPoolInfo}
                      />
                    ))}
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Select a resource group to show its stores.
                  </Typography>
                )}
              </Stack>
              <Box>
                <Typography variant="h6" mb={1}>
                  Resource Totals
                </Typography>
                <Box display="flex" flexWrap="wrap" gap={1}>
                  {allResourceTotals.map((resource) => (
                    <Card
                      key={resource}
                      variant="outlined"
                      sx={{ width: 160, minHeight: 64 }}
                    >
                      <CardContent
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 1,
                          p: 1,
                          "&:last-child": { pb: 1 },
                        }}
                      >
                        <Box
                          component="img"
                          src={resourceIconUrl(resource)}
                          alt=""
                          sx={{ width: 30, height: 30, objectFit: "contain" }}
                        />
                        <Box minWidth={0}>
                          <Typography variant="caption" noWrap display="block">
                            {splSymbolNames[resource] ?? resource}
                          </Typography>
                          <Typography variant="body2" fontWeight="bold">
                            {formatCompactNumber(
                              getResourceTotal(
                                resource,
                                playerOverview.ownedResources,
                                playerOverview.liquidityPoolInfo,
                                playerOverview.balances
                              ),
                              { maximumFractionDigits: 2 }
                            )}
                          </Typography>
                        </Box>
                      </CardContent>
                    </Card>
                  ))}
                </Box>
              </Box>
              <Box display={"flex"} flexWrap={"wrap"} gap={4}>
                <Box>
                  <Typography variant={"h5"} mb={2}>
                    Est. DEC Income
                  </Typography>
                  <Typography variant="h6">Production (/hr):</Typography>
                  {playerOverview.totalDec === null ? (
                    <Typography>Unavailable (missing price)</Typography>
                  ) : (
                    <InfoCreatableItem
                      icon={resourceIconUrl("DEC")}
                      title={"DEC"}
                      number={playerOverview.totalDec}
                      precision={3}
                    />
                  )}
                  {playerOverview.totalTaxDec && (
                    <>
                      <Typography variant="h6">Tax (/hr):</Typography>
                      <InfoCreatableItem
                        icon={resourceIconUrl("DEC")}
                        title={"DEC"}
                        number={playerOverview.totalTaxDec}
                        precision={3}
                      />
                    </>
                  )}
                </Box>
                <Box maxWidth={450} flex={1}>
                  <Typography variant={"h5"} ml={2} mb={2}>
                    Staked DEC Information
                  </Typography>
                  <DecStakeIndicator
                    title={`STAKED DEC MAX: ${formatCompactNumber(playerOverview.summarizedRegionInfo.deedsCount * 50_000, { maximumFractionDigits: 2 })}`}
                    maxPossibleStakedDec={
                      playerOverview.summarizedRegionInfo.deedsCount * 50_000
                    }
                    totalDecStaked={
                      playerOverview.summarizedRegionInfo.totalDecStaked
                    }
                    totalBuildingDecStaked={
                      playerOverview.summarizedRegionInfo.totalBuildingDecStaked
                    }
                    totalDecNeeded={
                      playerOverview.summarizedRegionInfo.totalDecNeeded
                    }
                    totalDecSaved={
                      playerOverview.summarizedRegionInfo.totalDecSaved
                    }
                    runiStakedDEC={
                      playerOverview.summarizedRegionInfo.runiCount * 50_000
                    }
                  />
                </Box>
              </Box>
              <Box flex={1}>
                <PlayerProductionOverview
                  productionPoints={
                    playerOverview.summarizedRegionInfo.productionPoints
                  }
                  rewardsPerHour={
                    playerOverview.summarizedRegionInfo.rewardsPerHour
                  }
                />
              </Box>

              <Box mt={2}>
                <Typography variant={"h5"}>Summarized</Typography>
                <Stack spacing={3}>
                  <DeedRarityTile
                    data={playerOverview.summarizedRegionInfo.rarities ?? {}}
                  />
                  <WorksiteTypeTile
                    data={playerOverview.summarizedRegionInfo.worksites ?? {}}
                  />
                  <BuildingTypeTile
                    data={playerOverview.summarizedRegionInfo.buildings ?? {}}
                  />
                  <DeedTypeTile
                    data={playerOverview.summarizedRegionInfo.deedTypes ?? {}}
                  />
                  <DeedStatusTile
                    data={
                      playerOverview.summarizedRegionInfo.plotStatuses ?? {}
                    }
                  />
                  <BoostTile
                    titleBoosts={
                      playerOverview.summarizedRegionInfo.titleBoosts ?? {}
                    }
                    totemBoosts={
                      playerOverview.summarizedRegionInfo.totemBoosts ?? {}
                    }
                    runiBoosts={
                      playerOverview.summarizedRegionInfo.runiBoosts ?? {}
                    }
                    rarityBoosts={
                      playerOverview.summarizedRegionInfo.deedRarityBoosts ?? {}
                    }
                  />
                  <DeedStats
                    totalBuildingInBox={
                      playerOverview.summarizedRegionInfo.totalBuildingInBox
                    }
                    totalUnstableTotems={
                      playerOverview.summarizedRegionInfo.totalUnstableTotems
                    }
                  />
                </Stack>{" "}
              </Box>
            </Box>
          )}
        </>
      )}
    </>
  );
}
