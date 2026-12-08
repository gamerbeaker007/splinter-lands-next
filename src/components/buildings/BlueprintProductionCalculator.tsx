"use client";

import BuildingImageLabel from "@/components/buildings/BuildingImageLabel";
import BuildingLevelInfo from "@/components/buildings/BuildingLevelInfo";
import {
  defaultPlotPp,
  findBlueprint,
  findCatalogBuilding,
  levelNumbers,
  workOrderDiscount,
  type BuildingCatalog,
} from "@/lib/shared/buildings/building-catalog";
import {
  affinities,
  buildingDefinitions,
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

export default function BlueprintProductionCalculator({
  catalog,
}: {
  catalog: BuildingCatalog;
}) {
  const [towerLevel, setTowerLevel] = useState(1);
  const [buildingId, setBuildingId] = useState<BuildingId>("mill");
  const [blueprintLevel, setBlueprintLevel] = useState(1);
  const [affinityId, setAffinityId] = useState<AffinityId>("life");
  const [quantity, setQuantity] = useState("1");
  const [plotPp, setPlotPp] = useState(() =>
    defaultPlotPp(findCatalogBuilding(catalog, "runology-tower"))
  );

  const tower = findCatalogBuilding(catalog, "runology-tower");
  const building = findCatalogBuilding(catalog, buildingId);
  const affinity = affinities.find((item) => item.id === affinityId)!;
  const blueprint = findBlueprint(catalog, buildingId, blueprintLevel);
  const blueprintIcon = blueprintIconUrl(blueprintLevel);
  const count = Number(quantity);
  const validCount = Number.isSafeInteger(count) && count > 0;
  const plotRate = Number(plotPp);
  const validPlotRate = Number.isFinite(plotRate) && plotRate > 0;
  const available =
    blueprint !== undefined && towerLevel >= blueprint.unlocksAt;
  const discount = workOrderDiscount(tower, towerLevel);
  const recipe = blueprint?.recipes[affinityId];
  const pp = (recipe?.pp ?? 0) * (1 - discount) * count;
  const requirementRows = recipe
    ? [
        {
          label: "Production Points (PP)",
          amount: pp,
          image: resourceImages["Production Points (PP)"],
        },
        ...[
          [recipe.food.name, recipe.food.amount] as const,
          ...Object.entries(recipe.inputs),
        ].map(([label, amount]) => ({
          label,
          amount: amount * count,
          image:
            productionImages[label] ?? resourceImages[label] ?? tower.image,
        })),
      ]
    : [];

  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Blueprint production costs
      </Typography>
      <Typography color="text.secondary">
        Calculate the costs to produce a chosen building blueprint at a Runology
        Tower.
      </Typography>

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
            <InputLabel id="blueprint-tower-level-label">
              Runology Tower level
            </InputLabel>
            <Select
              labelId="blueprint-tower-level-label"
              label="Runology Tower level"
              value={towerLevel}
              renderValue={() => (
                <BuildingImageLabel
                  image={tower.image}
                  label={`Runology Tower · Level ${towerLevel}`}
                  size={32}
                />
              )}
              onChange={(event) => setTowerLevel(Number(event.target.value))}
            >
              {levelNumbers(tower).map((level) => (
                <MenuItem key={level} value={level}>
                  <BuildingImageLabel
                    image={tower.image}
                    label={`Level ${level}`}
                  />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl fullWidth>
            <InputLabel id="blueprint-affinity-label">Plot affinity</InputLabel>
            <Select
              labelId="blueprint-affinity-label"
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
            helperText="Enter boosted PP per hour available to the Runology Tower from its workers and applicable bonuses."
          />
        </Box>
        <BuildingLevelInfo
          level={tower.levels[towerLevel - 1]}
          label="Runology Tower"
        />
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          Work Order
        </Typography>
        <Box
          display="grid"
          gridTemplateColumns={{ xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }}
          gap={2}
        >
          <FormControl fullWidth>
            <InputLabel id="blueprint-building-label">Blueprint for</InputLabel>
            <Select
              labelId="blueprint-building-label"
              label="Blueprint for"
              value={buildingId}
              renderValue={() => (
                <BuildingImageLabel
                  image={building.image}
                  label={building.name}
                />
              )}
              onChange={(event) =>
                setBuildingId(event.target.value as BuildingId)
              }
            >
              {buildingDefinitions.map((option) => (
                <MenuItem key={option.id} value={option.id}>
                  <BuildingImageLabel
                    image={option.image}
                    label={option.name}
                  />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl fullWidth>
            <InputLabel id="blueprint-level-label">Blueprint level</InputLabel>
            <Select
              labelId="blueprint-level-label"
              label="Blueprint level"
              value={blueprintLevel}
              renderValue={() => (
                <BuildingImageLabel
                  image={blueprintIcon}
                  label={`Level ${blueprintLevel}`}
                />
              )}
              onChange={(event) =>
                setBlueprintLevel(Number(event.target.value))
              }
            >
              {levelNumbers(building).map((level) => (
                <MenuItem key={level} value={level}>
                  <BuildingImageLabel
                    image={blueprintIconUrl(level)}
                    label={`Level ${level}`}
                  />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            type="number"
            label="Number of blueprints"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            inputProps={{ min: 1, step: 1 }}
            error={!validCount}
            helperText={
              !validCount ? "Enter a whole number greater than zero." : ""
            }
          />
        </Box>
      </Paper>

      {!available && (
        <Alert severity="warning">
          A level {towerLevel} Runology Tower cannot produce this blueprint.
          Choose a tower level that unlocks it.
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          Blueprint output
        </Typography>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <BuildingImageLabel
            image={blueprintIcon}
            label={
              blueprint?.name ??
              `${building.name} Blueprint (Level ${blueprintLevel})`
            }
            size={40}
          />
          <Typography fontWeight="bold">
            × {validCount ? formatNumber(count) : "—"}
          </Typography>
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          Total production requirements
        </Typography>
        {!validCount ? (
          <Alert severity="warning">Enter a valid blueprint quantity.</Alert>
        ) : (
          <Stack spacing={1}>
            {requirementRows.map(({ label, amount, image }) => (
              <Box
                key={label}
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                gap={2}
              >
                <BuildingImageLabel image={image} label={label} />
                <Typography fontWeight="bold">
                  {formatNumber(amount)}
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, bgcolor: "action.hover" }}>
        <Typography variant="h6">Estimated production time</Typography>
        <Typography variant="h5" color="primary.main" my={1}>
          {validCount && validPlotRate && available
            ? formatDuration(pp / plotRate)
            : available
              ? "Enter valid inputs"
              : "Not available at this tower level"}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {validPlotRate
            ? `${formatNumber(pp)} PP ÷ ${formatNumber(plotRate)} boosted PP/hour. The Runology Tower level discount is applied to the PP cost.`
            : "Enter a positive plot PP/hour value to calculate the estimate."}
        </Typography>
      </Paper>

      <Typography variant="body2" color="text.secondary">
        Runology Tower level determines which blueprints can be produced.
        Blueprint output types are soulbound and each blueprint is used once.{" "}
        <MuiLink
          href="https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/structures-and-resources/buildings/blueprints#how-do-you-get-blueprints"
          target="_blank"
          rel="noreferrer"
        >
          Blueprint production reference
        </MuiLink>
      </Typography>
    </Stack>
  );
}
