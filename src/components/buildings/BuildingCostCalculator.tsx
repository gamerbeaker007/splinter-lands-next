"use client";

import {
  affinities,
  buildingImageSrc,
  buildingImages,
  buildings,
  productionDiscount,
  productionImages,
  resourceImages,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import BuildingImageLabel from "@/components/buildings/BuildingImageLabel";
import BuildingLevelInfo from "@/components/buildings/BuildingLevelInfo";
import {
  Alert,
  Box,
  FormControl,
  InputLabel,
  Link as MuiLink,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";

type Props = {
  mode: "construction" | "upgrade";
};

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

export default function BuildingCostCalculator({ mode }: Props) {
  const [buildingId, setBuildingId] = useState<BuildingId>("mill");
  const [affinityId, setAffinityId] = useState<AffinityId>("life");
  const [currentLevel, setCurrentLevel] = useState(1);
  const [targetLevel, setTargetLevel] = useState(mode === "upgrade" ? 2 : 1);
  const [quantity, setQuantity] = useState("1");
  const [plotPp, setPlotPp] = useState("20000");

  const building = buildings.find((item) => item.id === buildingId)!;
  const affinity = affinities.find((item) => item.id === affinityId)!;
  const count = Number(quantity);
  const validCount = Number.isSafeInteger(count) && count > 0;
  const plotRate = Number(plotPp);
  const validPlotRate = Number.isFinite(plotRate) && plotRate > 0;
  const firstLevel = mode === "construction" ? 1 : currentLevel + 1;
  const totals = {
    pp: 0,
    dec: 0,
    food: 0,
    planks: 0,
    elementalStone: 0,
    ironBars: 0,
    tinBars: 0,
    copperBars: 0,
    rhodiumBars: 0,
    vanadiumBars: 0,
  };
  const blueprints: string[] = [];

  if (validCount && targetLevel >= firstLevel) {
    for (
      let levelNumber = firstLevel;
      levelNumber <= targetLevel;
      levelNumber++
    ) {
      const index = levelNumber - 1;
      const level = building.levels[index];
      totals.pp += level.pp * count;
      totals.dec += level.dec * count;
      totals.food += building.food[index] * count;
      totals.planks += level.planks * count;
      totals.elementalStone += level.elementalStone * count;
      totals.ironBars += level.ironBars * count;
      totals.tinBars += level.tinBars * count;
      totals.copperBars += level.copperBars * count;
      totals.rhodiumBars += level.rhodiumBars * count;
      totals.vanadiumBars += level.vanadiumBars * count;
      blueprints.push(`${building.name} Blueprint (Level ${levelNumber})`);
    }
  }

  const allRows: [string, number][] = [
    ["Production Points (PP)", totals.pp],
    ["DEC", totals.dec],
    [affinity.food, totals.food],
    ["Planks", totals.planks],
    [affinity.stone, totals.elementalStone],
    ["Iron Bars", totals.ironBars],
    ["Tin Bars", totals.tinBars],
    ["Copper Bars", totals.copperBars],
    ["Rhodium Bars", totals.rhodiumBars],
    ["Vanadium Bars", totals.vanadiumBars],
  ];
  const rows = allRows.filter(([, amount]) => amount > 0);

  const validTarget =
    mode === "construction"
      ? targetLevel >= 1 && targetLevel <= 5
      : targetLevel > currentLevel && targetLevel <= 5;

  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        {mode === "construction"
          ? "Building construction costs"
          : "Building level upgrade costs"}
      </Typography>
      <Typography color="text.secondary">
        Enter the number of buildings and choose a target level to total the
        Production Points and materials required.
      </Typography>

      <Alert severity="info">
        {mode === "construction"
          ? "Construction is for a new building. It totals the costs from level 1 through your chosen target."
          : "Level upgrades are for an existing building. They total only the levels after its current level through your chosen target."}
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
          <FormControl fullWidth>
            <InputLabel id="building-type-label">Building</InputLabel>
            <Select
              labelId="building-type-label"
              label="Building"
              value={buildingId}
              renderValue={() => (
                <BuildingImageLabel
                  image={building.image}
                  label={building.name}
                  size={32}
                />
              )}
              onChange={(event) =>
                setBuildingId(event.target.value as BuildingId)
              }
            >
              {buildings.map((item) => (
                <MenuItem key={item.id} value={item.id}>
                  <BuildingImageLabel image={item.image} label={item.name} />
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
          {mode === "upgrade" && (
            <FormControl fullWidth>
              <InputLabel id="current-level-label">Current level</InputLabel>
              <Select
                labelId="current-level-label"
                label="Current level"
                value={currentLevel}
                renderValue={() => (
                  <BuildingImageLabel
                    image={building.image}
                    label={`Level ${currentLevel}`}
                    size={32}
                  />
                )}
                onChange={(event) => {
                  const nextLevel = Number(event.target.value);
                  setCurrentLevel(nextLevel);
                  if (targetLevel <= nextLevel) setTargetLevel(nextLevel + 1);
                }}
              >
                {[1, 2, 3, 4].map((level) => (
                  <MenuItem key={level} value={level}>
                    <BuildingImageLabel
                      image={building.image}
                      label={`Level ${level}`}
                    />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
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
              {[1, 2, 3, 4, 5]
                .filter(
                  (level) => mode === "construction" || level > currentLevel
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
        {mode === "upgrade" && (
          <BuildingLevelInfo level={currentLevel} label="Current building" />
        )}
        <BuildingLevelInfo level={targetLevel} label="Target building" />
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

      {mode === "upgrade" && (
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
              mode === "construction"
                ? `${building.name} · new building to Level ${targetLevel}`
                : `${building.name} · Level ${currentLevel} to Level ${targetLevel}`
            }
            size={76}
          />
          <Typography variant="subtitle1" fontWeight="bold">
            {mode === "construction"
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
                      key={blueprint}
                      display="flex"
                      justifyContent="space-between"
                      alignItems="center"
                      gap={2}
                    >
                      <BuildingImageLabel
                        image={buildingImages[buildingId]}
                        label={blueprint}
                      />
                      <Typography fontWeight="bold">
                        {formatNumber(count)}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
              {mode === "upgrade" && validTarget && (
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
                    {Math.round(productionDiscount[currentLevel - 1] * 100)}%
                    {" → "}Level {targetLevel}:{" "}
                    {Math.round(productionDiscount[targetLevel - 1] * 100)}%
                    {" off future work-order PP"}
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
                          {Math.round(productionDiscount[level - 1] * 100)}% off
                          work-order PP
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
          Estimated construction time
        </Typography>
        <Typography variant="h5" color="primary.main" my={1}>
          {validTarget && validCount && validPlotRate
            ? formatDuration(totals.pp / plotRate)
            : "Enter valid inputs"}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {validPlotRate
            ? `${formatNumber(totals.pp)} PP ÷ ${formatNumber(plotRate)} base PP/hour. Construction and level-up time use base production, before bonuses.`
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
