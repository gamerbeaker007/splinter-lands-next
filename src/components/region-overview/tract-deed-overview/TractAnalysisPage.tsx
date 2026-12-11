"use client";

import { LandDeedCard } from "@/components/player-overview/deed-overview/land-deed-card/LandDeedCard";
import {
  worksiteProductionResource,
  worksiteRewardShares,
} from "@/lib/shared/worksiteResource";
import LoadingComponent from "@/components/ui/LoadingComponent";
import { Resource } from "@/constants/resource/resource";
import { useCardDetailsAction } from "@/hooks/useCardDetails";
import { useTractDeedData } from "@/hooks/useTractDeedData";
import { getDeedWorksiteType } from "@/lib/filters";
import { WorksiteType } from "@/types/planner/primitives";
import { ProductionPoints } from "@/types/productionPoints";
import {
  Alert,
  Autocomplete,
  Box,
  LinearProgress,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { useState } from "react";
import PlayerTopTenTile from "../summary/PlayerTopTenTile";
import ActiveChart from "./ActiveChart";
import RegionTractSelector from "./RegionTractSelector";
import ResourcePPChart from "./ResourcePPChart";
import ResourceRewardChart from "./ResourceRewardChart";
import TaxOwnerTile from "./TaxOwnerTile";
import TotalActiveTile from "./TotalActiveTile";

type ZoomKey = "small" | "medium" | "large";

export default function TractAnalysisPage() {
  const [selectedRegion, setSelectedRegion] = useState<number | "">("");
  const [selectedTract, setSelectedTract] = useState<number | "">("");
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);
  const {
    cardDetails,
    loading: cardLoading,
    error: cardError,
  } = useCardDetailsAction();
  const { deeds, loadingText, error, warning, total, progress } =
    useTractDeedData(selectedRegion, selectedTract);

  // --- Large-screen zoom controls ---
  const theme = useTheme();
  const isLargeUp = useMediaQuery(theme.breakpoints.up("lg"));
  const [lgZoom, setLgZoom] = useState<ZoomKey>("large"); // default 100% on large screens
  const zoomMap: Record<ZoomKey, string> = {
    small: "50%",
    medium: "75%",
    large: "100%",
  };
  const handleZoomChange = (
    _: React.MouseEvent<HTMLElement>,
    value: ZoomKey | null
  ) => {
    if (value) setLgZoom(value);
  };
  // ------

  const handleRegionChange = (value: number) => {
    setSelectedRegion(value);
    setSelectedTract(""); // Reset tract when region changes
    setSelectedPlayers([]);
  };

  const handleTractChange = (value: number) => {
    setSelectedTract(value);
    setSelectedPlayers([]);
  };

  if (cardLoading) {
    return <LoadingComponent title="Loading card details..." />;
  }

  if (cardError || error) {
    return (
      <Alert severity="error" sx={{ mt: 2 }}>
        {cardError || error}
      </Alert>
    );
  }

  type AccumulatedData = {
    totalActive: number;
    totalInactive: number;
    players: Record<string, number>;
    playersActive: Record<string, { active: number; inactive: number }>;
    tax_type: WorksiteType;
    tax_owner: string;
    rewardsPerHour: Record<Resource, number>;
    production: Record<Resource, ProductionPoints>;
  };

  const tractData = deeds?.reduce(
    (acc, deed) => {
      const player = deed.player;
      const worksiteType = (getDeedWorksiteType(deed) ?? "") as WorksiteType;
      // Ore mines as ORE (rewards as the individual ores), a Keep/Castle as
      // the TRIFOIL it mints.
      const resource = worksiteProductionResource(deed) as Resource;
      const rewardsPerHour = deed.worksiteDetail?.rewards_per_hour ?? 0;
      const basePP = deed.stakingDetail?.total_base_pp_after_cap ?? 0;
      const boostedPP = deed.stakingDetail?.total_harvest_pp ?? 0;

      acc.players[player] = (acc.players[player] || 0) + 1;
      acc.playersActive[player] = {
        active: (acc.playersActive[player]?.active || 0) + (basePP > 0 ? 1 : 0),
        inactive:
          (acc.playersActive[player]?.inactive || 0) + (basePP === 0 ? 1 : 0),
      };

      if (basePP > 0) {
        acc.totalActive += 1;
      } else {
        acc.totalInactive += 1;
      }

      if (deed.worksiteDetail?.token_symbol === "TAX") {
        acc.tax_type = worksiteType;
        acc.tax_owner = player;
      }

      // Accumulate rewards per hour
      if (rewardsPerHour > 0) {
        for (const [symbol, share] of Object.entries(
          worksiteRewardShares(deed)
        )) {
          if (share <= 0) continue;
          const key = symbol as Resource;
          acc.rewardsPerHour[key] =
            (acc.rewardsPerHour[key] || 0) + rewardsPerHour * share;
        }
      }

      // Accumulate PP
      if (basePP && resource) {
        acc.production[resource] = {
          basePP: (acc.production[resource]?.basePP || 0) + basePP,
          boostedPP: (acc.production[resource]?.boostedPP || 0) + boostedPP,
        };
      }

      return acc;
    },
    {
      totalActive: 0,
      totalInactive: 0,
      players: {},
      playersActive: {},
      tax_type: "",
      tax_owner: "",
      rewardsPerHour: {},
      production: {},
    } as AccumulatedData
  );

  const hasDataLoaded = cardDetails && tractData && deeds && deeds.length > 0;
  const playerOptions = Array.from(
    new Set(deeds.flatMap((deed) => (deed.player ? [deed.player] : [])))
  ).sort((a, b) => a.localeCompare(b));
  const activePlayers = selectedPlayers.filter((player) =>
    playerOptions.includes(player)
  );
  const visibleDeeds =
    activePlayers.length === 0
      ? deeds
      : deeds.filter(
          (deed) => deed.player && activePlayers.includes(deed.player)
        );

  return (
    <>
      <Box mt={2}>
        <RegionTractSelector
          selectedRegion={selectedRegion}
          selectedTract={selectedTract}
          onRegionChange={handleRegionChange}
          onTractChange={handleTractChange}
        />
      </Box>

      {loadingText ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body1">{loadingText}</Typography>
          {total > 0 && (
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{ mt: 1 }}
            />
          )}
        </Box>
      ) : warning ? (
        <Alert severity="warning" sx={{ mt: 2, mb: 2 }}>
          {warning}
        </Alert>
      ) : (
        <>
          {hasDataLoaded && (
            <Box sx={{ mb: 2 }}>
              <Box display={"flex"} gap={2} flexWrap="wrap" mb={2}>
                <PlayerTopTenTile players={tractData.players} />
                <TotalActiveTile
                  totalActive={tractData.totalActive}
                  totalInactive={tractData.totalInactive}
                />
                <TaxOwnerTile
                  player={tractData.tax_owner}
                  worksiteType={tractData.tax_type}
                />
              </Box>
              <Box mb={2}>
                <ActiveChart playersActive={tractData.playersActive} />
              </Box>
              <Box
                display="flex"
                flexDirection={"row"}
                flexWrap="wrap"
                gap={2}
                sx={{ width: "100%" }}
              >
                <Box sx={{ flex: 1, minWidth: 300 }}>
                  <ResourcePPChart production={tractData.production} />
                </Box>
                <Box sx={{ flex: 1, minWidth: 300 }}>
                  <ResourceRewardChart
                    rewardsPerHour={tractData.rewardsPerHour}
                  />
                </Box>
              </Box>
            </Box>
          )}
          {hasDataLoaded && (
            <Box sx={{ mb: 2 }}>
              <Autocomplete
                multiple
                options={playerOptions}
                value={activePlayers}
                onChange={(_, players) => setSelectedPlayers(players)}
                size="small"
                sx={{ maxWidth: 400, mb: 2 }}
                renderInput={(params) => (
                  <TextField {...params} label="Filter deed cards by player" />
                )}
              />
              {isLargeUp && (
                <ToggleButtonGroup
                  color="primary"
                  exclusive
                  value={lgZoom}
                  onChange={handleZoomChange}
                  aria-label="Zoom controls"
                  size="small"
                >
                  <ToggleButton value="small" aria-label="Small zoom">
                    Small
                  </ToggleButton>
                  <ToggleButton value="medium" aria-label="Medium zoom">
                    Medium
                  </ToggleButton>
                  <ToggleButton value="large" aria-label="Large zoom">
                    Large
                  </ToggleButton>
                </ToggleButtonGroup>
              )}
            </Box>
          )}

          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: 2,
              justifyContent: "left",
            }}
          >
            {hasDataLoaded
              ? visibleDeeds.map((deed) => (
                  <Box
                    key={deed.plot_id}
                    sx={{
                      minWidth: 800,
                      // For xs/sm/md: keep your defaults. For lg+: use toggle selection.
                      zoom: {
                        xs: "35%",
                        sm: "65%",
                        md: "75%",
                        lg: isLargeUp ? zoomMap[lgZoom] : "80%",
                      },
                    }}
                  >
                    <LandDeedCard
                      key={deed.deed_uid}
                      deed={deed}
                      cardDetails={cardDetails!}
                      showOwnershipInfo={true}
                    />
                  </Box>
                ))
              : null}
          </Box>
        </>
      )}
    </>
  );
}
