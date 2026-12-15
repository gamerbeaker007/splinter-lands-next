"use client";

import BuildingImageLabel from "@/components/buildings/BuildingImageLabel";
import BuildingLevelInfo from "@/components/buildings/BuildingLevelInfo";
import BuildingToggleGroup from "@/components/buildings/BuildingToggleGroup";
import {
  defaultPlotPp,
  findCatalogBuilding,
  levelNumbers,
  workOrderDiscount,
  type BuildingCatalog,
} from "@/lib/shared/buildings/building-catalog";
import {
  affinities,
  buildingImageSrc,
  productionImages,
  resourceImages,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import { blueprintIconUrl } from "@/lib/shared/resourceIcons";
import {
  Alert,
  Box,
  FormControl,
  InputLabel,
  MenuItem,
  Link as MuiLink,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);

const formatDuration = (hours: number) => {
  const minutes = Math.ceil(hours * 60);
  const days = Math.floor(minutes / (24 * 60));
  const remainingHours = Math.floor((minutes % (24 * 60)) / 60);
  const remainingMinutes = minutes % 60;
  const parts = [
    days > 0 ? `${days}d` : null,
    remainingHours > 0 ? `${remainingHours}h` : null,
    remainingMinutes > 0 ? `${remainingMinutes}m` : null,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" ") : "Less than 1m";
};

export default function BuildingCostCalculator({
  catalog,
}: {
  catalog: BuildingCatalog;
}) {
  const [buildingId, setBuildingId] = useState<BuildingId>("mill");
  const [affinityId, setAffinityId] = useState<AffinityId>("life");
  const [currentLevel, setCurrentLevel] = useState<number | null>(null);
  const [targetLevel, setTargetLevel] = useState(1);
  const [quantity, setQuantity] = useState("1");
  const [plotPp, setPlotPp] = useState(() =>
    defaultPlotPp(findCatalogBuilding(catalog, buildingId))
  );

  const building = findCatalogBuilding(catalog, buildingId);
  const affinity = affinities.find((item) => item.id === affinityId)!;
  const count = Number(quantity);
  const validCount = Number.isSafeInteger(count) && count > 0;
  const plotRate = Number(plotPp);
  const validPlotRate = Number.isFinite(plotRate) && plotRate > 0;
  const firstLevel = currentLevel === null ? 1 : currentLevel + 1;
  const totals = new Map<string, number>([["Production Points (PP)", 0]]);
  const blueprints: { symbol: string; level: number; label: string }[] = [];

  if (validCount && targetLevel >= firstLevel) {
    for (const level of building.levels) {
      if (level.level < firstLevel || level.level > targetLevel) continue;
      totals.set(
        "Production Points (PP)",
        totals.get("Production Points (PP)")! + level.constructionPp * count
      );
      for (const [name, amount] of Object.entries(
        level.constructionCosts[affinityId]
      )) {
        totals.set(name, (totals.get(name) ?? 0) + amount * count);
      }
      if (level.blueprint && level.blueprintSymbol) {
        blueprints.push({
          symbol: level.blueprintSymbol,
          level: level.level,
          label: level.blueprint,
        });
      }
    }
  }

  const allRows = [...totals];
  const totalPp = totals.get("Production Points (PP)")!;
  const rows = allRows.filter(([, amount]) => amount > 0);

  const validTarget =
    targetLevel >= firstLevel && targetLevel <= building.levels.length;

  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Building construction and upgrade costs
      </Typography>
      <Typography color="text.secondary">
        Select None for a new building, or choose its current level to calculate
        upgrades. Then choose a target level to total the Production Points and
        materials required.
      </Typography>

      <Alert severity="info">
        {currentLevel === null
          ? "A current level of None calculates construction from level 1 through the target level."
          : `Building upgrades from level ${currentLevel} total only the levels after the current level through the target.`}
      </Alert>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          Configuration
        </Typography>
        <Box
          display="grid"
          gridTemplateColumns={{ xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }}
          gap={2}
        >
          <BuildingToggleGroup
            label="Building"
            value={buildingId}
            onChange={setBuildingId}
          />
          <FormControl fullWidth>
            <InputLabel id="current-level-label">Current level</InputLabel>
            <Select
              labelId="current-level-label"
              label="Current level"
              value={currentLevel ?? "none"}
              renderValue={() =>
                currentLevel === null ? (
                  "None"
                ) : (
                  <BuildingImageLabel
                    image={building.image}
                    label={`Level ${currentLevel}`}
                    size={32}
                  />
                )
              }
              onChange={(event) => {
                const nextLevel =
                  event.target.value === "none"
                    ? null
                    : Number(event.target.value);
                setCurrentLevel(nextLevel);
                if (nextLevel === null) {
                  setTargetLevel(1);
                } else if (targetLevel <= nextLevel) {
                  setTargetLevel(nextLevel + 1);
                }
              }}
            >
              <MenuItem value="none">None</MenuItem>
              {levelNumbers(building)
                .slice(0, -1)
                .map((level) => (
                  <MenuItem key={level} value={level}>
                    <BuildingImageLabel
                      image={building.image}
                      label={`Level ${level}`}
                    />
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
          <FormControl fullWidth>
            <InputLabel id="target-level-label">Target level</InputLabel>
            <Select
              labelId="target-level-label"
              label="Target level"
              value={targetLevel}
              renderValue={() => (
                <BuildingImageLabel
                  image={building.image}
                  label={`Level ${targetLevel}`}
                  size={32}
                />
              )}
              onChange={(event) => setTargetLevel(Number(event.target.value))}
            >
              {levelNumbers(building)
                .filter(
                  (level) => currentLevel === null || level > currentLevel
                )
                .map((level) => (
                  <MenuItem key={level} value={level}>
                    <BuildingImageLabel
                      image={building.image}
                      label={`Level ${level}`}
                    />
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
          <FormControl fullWidth>
            <InputLabel id="building-affinity-label">Plot affinity</InputLabel>
            <Select
              labelId="building-affinity-label"
              label="Plot affinity"
              value={affinityId}
              renderValue={() => (
                <BuildingImageLabel
                  image={productionImages[affinity.food]}
                  label={`${affinity.name} (${affinity.food})`}
                  size={32}
                />
              )}
              onChange={(event) =>
                setAffinityId(event.target.value as AffinityId)
              }
            >
              {affinities.map((item) => (
                <MenuItem key={item.id} value={item.id}>
                  <BuildingImageLabel
                    image={productionImages[item.food]}
                    label={`${item.name} (${item.terrains})`}
                  />
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            fullWidth
            type="number"
            label="Plot PP"
            value={plotPp}
            onChange={(event) => setPlotPp(event.target.value)}
            inputProps={{ min: 1, step: "any" }}
            error={!validPlotRate}
            helperText="Enter base PP per hour. Construction and level-up time use base plot PP, before card and plot bonuses."
          />
        </Box>
        {currentLevel !== null && (
          <BuildingLevelInfo
            level={building.levels[currentLevel - 1]}
            label="Current building"
          />
        )}
        <BuildingLevelInfo
          level={building.levels[targetLevel - 1]}
          label="Target building"
        />
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          Work Order
        </Typography>
        <TextField
          fullWidth
          type="number"
          label="Number of buildings"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          inputProps={{ min: 1, step: 1 }}
          error={!validCount}
          helperText={
            !validCount ? "Enter a whole number greater than zero." : ""
          }
        />
      </Paper>

      <Alert severity="info">
        Food and elemental stone depend on the building plot&apos;s terrain
        affinity ({affinity.terrains} is {affinity.name}). Grain cannot replace
        elemental food for construction. Each level&apos;s costs are separate;
        this calculator adds only the levels being built.
      </Alert>

      {currentLevel !== null && (
        <Alert severity="info">
          Blueprint requirements are one blueprint for each level being upgraded
          to. Blueprint costs in Research are not included here.
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <BuildingImageLabel
            image={building.image}
            label={
              currentLevel === null
                ? `${building.name} · new building to Level ${targetLevel}`
                : `${building.name} · Level ${currentLevel} to Level ${targetLevel}`
            }
            size={76}
          />
          <Typography variant="subtitle1" fontWeight="bold">
            {currentLevel === null
              ? "Construction requirements"
              : "Upgrade requirements"}{" "}
            · × {validCount ? formatNumber(count) : "—"}
          </Typography>
          {!validTarget || !validCount ? (
            <Alert severity="warning">
              Choose a valid level and building count.
            </Alert>
          ) : (
            <Stack spacing={1}>
              {rows.map(([name, amount]) => {
                const image =
                  resourceImages[name] ??
                  productionImages[name] ??
                  building.image;
                return (
                  <Box
                    key={name}
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                    gap={2}
                  >
                    <Box display="flex" alignItems="center" gap={1}>
                      <Box
                        component="img"
                        src={buildingImageSrc(image)}
                        alt=""
                        aria-hidden="true"
                        sx={{ width: 38, height: 38, objectFit: "contain" }}
                      />
                      <Typography>{name}</Typography>
                    </Box>
                    <Typography fontWeight="bold">
                      {formatNumber(amount)}
                    </Typography>
                  </Box>
                );
              })}
              {blueprints.length > 0 && (
                <Box>
                  <Typography fontWeight="bold" mt={1}>
                    Required blueprints
                  </Typography>
                  {blueprints.map((blueprint) => (
                    <Box
                      key={blueprint.symbol}
                      display="flex"
                      justifyContent="space-between"
                      alignItems="center"
                      gap={2}
                    >
                      <BuildingImageLabel
                        image={blueprintIconUrl(blueprint.level)}
                        label={blueprint.label}
                      />
                      <Typography fontWeight="bold">
                        {formatNumber(count)}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
              {currentLevel !== null && validTarget && (
                <Box
                  sx={{
                    mt: 1,
                    pt: 2,
                    borderTop: 1,
                    borderColor: "divider",
                  }}
                >
                  <Typography variant="subtitle1" fontWeight="bold">
                    Work-order PP discount
                  </Typography>
                  <Typography variant="body2" color="text.secondary" mb={1}>
                    Current Level {currentLevel}:{" "}
                    {Math.round(
                      workOrderDiscount(building, currentLevel) * 100
                    )}
                    %{" → "}Level {targetLevel}:{" "}
                    {Math.round(workOrderDiscount(building, targetLevel) * 100)}
                    %{" off future work-order PP"}
                  </Typography>
                  <Stack spacing={0.5}>
                    {Array.from(
                      { length: targetLevel - currentLevel },
                      (_, index) => currentLevel + index + 1
                    ).map((level) => (
                      <Box
                        key={level}
                        display="flex"
                        justifyContent="space-between"
                        alignItems="center"
                        gap={2}
                      >
                        <BuildingImageLabel
                          image={building.image}
                          label={`Level ${level}`}
                          size={30}
                        />
                        <Typography>
                          {Math.round(workOrderDiscount(building, level) * 100)}
                          % off work-order PP
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    This discount reduces PP for future work orders only. It
                    does not reduce the upgrade PP or materials listed above.
                  </Typography>
                </Box>
              )}
            </Stack>
          )}
        </Stack>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2, bgcolor: "action.hover" }}>
        <Typography variant="subtitle1" fontWeight="bold">
          {currentLevel === null
            ? "Estimated construction time"
            : "Estimated upgrade time"}
        </Typography>
        <Typography variant="h5" color="primary.main" my={1}>
          {validTarget && validCount && validPlotRate
            ? formatDuration(totalPp / plotRate)
            : "Enter valid inputs"}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {validPlotRate
            ? `${formatNumber(totalPp)} PP ÷ ${formatNumber(plotRate)} base PP/hour. Construction and level-up time use base production, before bonuses.`
            : "Enter a positive plot PP/hour value to calculate the estimate."}
        </Typography>
      </Paper>
      <Typography variant="body2" color="text.secondary">
        This shows normal construction costs. Time Crystal use (which can avoid
        food costs) and the separate Research/food inputs to produce each
        blueprint are not calculated.{" "}
        <MuiLink
          href="https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/misc/building-construction-costs"
          target="_blank"
          rel="noreferrer"
        >
          Construction cost reference
        </MuiLink>
        {" · "}
        <MuiLink
          href="https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/plot-and-resource-management/elemental-affinities"
          target="_blank"
          rel="noreferrer"
        >
          Elemental affinities
        </MuiLink>
        {" · "}
        <MuiLink
          href="https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/structures-and-resources/buildings/blueprints"
          target="_blank"
          rel="noreferrer"
        >
          Blueprint requirements
        </MuiLink>
      </Typography>
    </Stack>
  );
}
