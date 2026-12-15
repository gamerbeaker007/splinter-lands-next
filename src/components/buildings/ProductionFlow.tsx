"use client";

import BuildingImageLabel from "@/components/buildings/BuildingImageLabel";
import {
  findCatalogBuilding,
  levelNumbers,
  type BuildingCatalog,
  type ProductionItem,
} from "@/lib/shared/buildings/building-catalog";
import {
  affinities,
  buildingDefinitions,
  buildingImageSrc,
  productionImages,
  resourceImages,
  worksites,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import {
  buildProductionFlow,
  getFlowWorksite,
  getWorksitePlotDescription,
  rawResources,
  sumBaseResources,
  type FlowNode,
  type FlowSettings,
} from "@/lib/shared/buildings/production-flow";
import {
  Alert,
  Avatar,
  Box,
  ButtonBase,
  Checkbox,
  Chip,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 }).format(value);

const magicalResources: string[] = affinities.flatMap((affinity) =>
  affinity.magicalResource ? [affinity.magicalResource] : []
);
const outputGroupsFor = (productionItems: ProductionItem[]) => {
  const productsFor = (...buildingIds: BuildingId[]) =>
    productionItems
      .filter((item) => buildingIds.includes(item.building))
      .map((item) => item.name);
  return [
    {
      label: "Base resources",
      names: rawResources.filter((name) => !magicalResources.includes(name)),
    },
    { label: "Magical resources", names: magicalResources },
    { label: "Elemental food", names: productsFor("mill") },
    { label: "Elemental stones", names: productsFor("blast-furnace") },
    {
      label: "Refined resources",
      names: productsFor("foundry", "sawmill", "aura-lab", "runology-tower"),
    },
    {
      label: "Crafted items",
      names: productsFor("artifice-assembly", "arcane-dispensary"),
    },
    { label: "Blueprints", names: ["Blueprint"] },
  ];
};

/**
 * A building's inputs across its recipes. An input that changes with the plot
 * affinity is shown by its role ("Affinity food") instead of every variant.
 */
function buildingInputLabels(products: ProductionItem[]): string[] {
  const labels: string[] = [];
  for (const item of products) {
    const recipes = Object.values(item.recipes);
    const namesPerRecipe = recipes.map(
      (recipe) => new Set([recipe.food.name, ...Object.keys(recipe.inputs)])
    );
    for (const names of namesPerRecipe) {
      for (const name of names) {
        const constant = namesPerRecipe.every((other) => other.has(name));
        const label = constant
          ? name
          : affinities.some((affinity) => affinity.food === name)
            ? "Affinity food"
            : affinities.some((affinity) => affinity.stone === name)
              ? "Affinity stone"
              : "Plot magical resource";
        if (!labels.includes(label)) labels.push(label);
      }
    }
  }
  return labels;
}

function outputImageSrc(name: string) {
  const image =
    productionImages[name] ??
    resourceImages[name] ??
    (name.includes("Blueprint") ? "blueprint.png" : undefined);
  return image ? buildingImageSrc(image) : undefined;
}

function FlowBranch({
  node,
  settings,
  onSettingsChange,
}: {
  node: FlowNode;
  settings: FlowSettings;
  onSettingsChange: (settings: FlowSettings) => void;
}) {
  const building = buildingDefinitions.find(
    (entry) => entry.id === node.building
  );
  const image = outputImageSrc(node.name);
  const worksite = node.source ? getFlowWorksite(node.name) : undefined;
  const affinity = node.building
    ? (settings[node.building]?.affinity ?? "life")
    : "life";

  return (
    <Box>
      <Paper variant="outlined" sx={{ p: 1.5, bgcolor: "background.paper" }}>
        <Stack spacing={1}>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
          >
            {image && (
              <Box
                component="img"
                src={image}
                alt=""
                sx={{ width: 36, height: 36, objectFit: "contain" }}
              />
            )}
            <Typography fontWeight="bold">
              {formatNumber(node.quantity)} × {node.name}
            </Typography>
            {node.source && (
              <Typography color="text.secondary" variant="body2">
                · {node.source}
                {worksite ? ` · ${getWorksitePlotDescription(worksite)}` : ""}
              </Typography>
            )}
          </Stack>
          {building && node.building && node.level && (
            <>
              <Typography variant="body2" color="text.secondary">
                {building.name} · {formatNumber(node.pp ?? 0)} PP
                {node.minimumLevel && node.minimumLevel > 1
                  ? ` · minimum level ${node.minimumLevel}`
                  : ""}
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <TextField
                  select
                  size="small"
                  label={`${building.name} level`}
                  value={node.level}
                  onChange={(event) =>
                    onSettingsChange({
                      ...settings,
                      [building.id]: {
                        level: Number(event.target.value),
                        affinity,
                      },
                    })
                  }
                  sx={{ minWidth: 160 }}
                >
                  {(node.levelOptions ?? []).map((level) => (
                    <MenuItem key={level} value={level}>
                      Level {level}
                    </MenuItem>
                  ))}
                </TextField>
                {building.id !== "mill" && (
                  <TextField
                    select
                    size="small"
                    label={`${building.name} plot affinity`}
                    value={affinity}
                    onChange={(event) =>
                      onSettingsChange({
                        ...settings,
                        [building.id]: {
                          level: node.level!,
                          affinity: event.target.value as AffinityId,
                        },
                      })
                    }
                    sx={{ minWidth: 200 }}
                  >
                    {affinities.map((entry) => (
                      <MenuItem key={entry.id} value={entry.id}>
                        {entry.name} ({entry.terrains})
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              </Stack>
            </>
          )}
        </Stack>
      </Paper>
      {node.inputs.length > 0 && (
        <Box
          sx={{
            ml: { xs: 1, sm: 3 },
            borderLeft: 1,
            borderColor: "divider",
          }}
        >
          {node.inputs.map((input) => (
            <Box
              key={input.name}
              display="flex"
              alignItems="flex-start"
              py={0.5}
            >
              <Typography
                aria-label={`feeds into ${node.name}`}
                color="primary.main"
                sx={{ px: 0.5, pt: 1 }}
              >
                ←
              </Typography>
              <Box flex={1} minWidth={0}>
                <FlowBranch
                  node={input}
                  settings={settings}
                  onSettingsChange={onSettingsChange}
                />
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

function AllFlows({
  catalog,
  onSelect,
}: {
  catalog: BuildingCatalog;
  onSelect: (name: string) => void;
}) {
  return (
    <Box
      sx={{
        columnCount: { xs: 1, md: 2, xl: 3 },
        columnGap: 2,
        "& > *": { breakInside: "avoid", mb: 2 },
      }}
    >
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6">Raw resource worksites</Typography>
        <Stack spacing={1} mt={1}>
          {worksites.map((site) => (
            <Box key={site.name}>
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
              >
                <BuildingImageLabel
                  image={site.image}
                  label={site.name}
                  size={32}
                />
                <Typography color="primary.main" aria-hidden="true">
                  →
                </Typography>
                {(site.resource === "Ores"
                  ? rawResources.filter((name) => name.endsWith(" Ore"))
                  : [site.resource]
                ).map((name) => (
                  <Box
                    key={name}
                    component="img"
                    src={outputImageSrc(name)}
                    alt={name}
                    title={name}
                    sx={{ width: 28, height: 28, objectFit: "contain" }}
                  />
                ))}
                <Typography variant="body2">{site.resource}</Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary">
                {getWorksitePlotDescription(site)}
              </Typography>
            </Box>
          ))}
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
          >
            <BuildingImageLabel
              image="keep.png"
              label="Castle / Keep"
              size={32}
            />
            <Typography color="primary.main" aria-hidden="true">
              →
            </Typography>
            <BuildingImageLabel
              image="trifoil_shards.webp"
              label="Trifoil Shards"
              size={28}
            />
          </Stack>
        </Stack>
      </Paper>
      {catalog.buildings.map((building) => {
        const products = catalog.productionItems.filter(
          (item) => item.building === building.id
        );
        const inputs = buildingInputLabels(products);
        return (
          <Paper key={building.id} variant="outlined" sx={{ p: 2 }}>
            <BuildingImageLabel
              image={building.image}
              label={building.name}
              size={48}
            />
            <Typography variant="body2" color="text.secondary" mt={1}>
              Inputs: {inputs.join(", ")}
              {building.id === "runology-tower"
                ? ", Research (blueprints)"
                : ""}
            </Typography>
            <Typography color="primary.main" aria-hidden="true">
              ↓
            </Typography>
            <Box display="flex" flexWrap="wrap" gap={0.5}>
              {products.map((item) => (
                <Chip
                  key={item.name}
                  avatar={
                    <Avatar
                      variant="square"
                      src={outputImageSrc(item.name)}
                      alt=""
                      sx={{ bgcolor: "transparent", objectFit: "contain" }}
                    />
                  }
                  label={`${item.name}${item.unlocksAt > 1 ? ` · L${item.unlocksAt}+` : ""}`}
                  onClick={() => onSelect(item.name)}
                  size="small"
                />
              ))}
              {building.id === "runology-tower" && (
                <Chip
                  label="Blueprint"
                  avatar={
                    <Avatar
                      variant="square"
                      src={outputImageSrc("Blueprint")}
                      alt=""
                      sx={{ bgcolor: "transparent" }}
                    />
                  }
                  size="small"
                  onClick={() => onSelect("Blueprint")}
                />
              )}
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}

export default function ProductionFlow({
  catalog,
}: {
  catalog: BuildingCatalog;
}) {
  const outputGroups = outputGroupsFor(catalog.productionItems);
  const [selected, setSelected] = useState("Planks");
  const [quantity, setQuantity] = useState("1");
  const [showAll, setShowAll] = useState(false);
  const [settings, setSettings] = useState<FlowSettings>({});
  const [blueprintBuilding, setBlueprintBuilding] =
    useState<BuildingId>("mill");
  const [blueprintLevel, setBlueprintLevel] = useState(1);
  const count = Number(quantity);
  const validCount = Number.isSafeInteger(count) && count > 0;
  const blueprint =
    selected === "Blueprint"
      ? { building: blueprintBuilding, level: blueprintLevel }
      : undefined;
  const flow =
    validCount && !showAll
      ? buildProductionFlow(catalog, selected, count, settings, blueprint)
      : null;
  const selectOutput = (name: string) => {
    setSelected(name);
    setShowAll(false);
  };

  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Resource production flow
      </Typography>
      <Typography color="text.secondary">
        Select an output to trace its ingredients back to their sources. Each
        arrow points from an input towards its parent product.
      </Typography>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          Choose an output
        </Typography>
        <Box
          display="grid"
          gridTemplateColumns={{ xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }}
          gap={2}
        >
          {outputGroups.map((group) => (
            <Box key={group.label}>
              <Typography
                variant="subtitle2"
                color="text.secondary"
                gutterBottom
              >
                {group.label}
              </Typography>
              <Box display="flex" flexWrap="wrap" gap={1}>
                {group.names.map((name) => {
                  const active = selected === name && !showAll;
                  return (
                    <ButtonBase
                      key={name}
                      aria-label={name}
                      aria-pressed={active}
                      onClick={() => selectOutput(name)}
                      sx={{
                        width: 64,
                        flexDirection: "column",
                        justifyContent: "flex-start",
                        gap: 0.5,
                        borderRadius: 1,
                        "&.Mui-focusVisible": {
                          outline: "2px solid",
                          outlineColor: "primary.main",
                        },
                      }}
                    >
                      <Box
                        sx={{
                          width: 64,
                          height: 64,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: 1,
                          borderColor: active ? "primary.main" : "divider",
                          borderRadius: 1,
                          bgcolor: active
                            ? "action.selected"
                            : "background.paper",
                        }}
                      >
                        <Box
                          component="img"
                          src={outputImageSrc(name)}
                          alt=""
                          sx={{ width: 48, height: 48, objectFit: "contain" }}
                        />
                      </Box>
                      <Typography
                        variant="caption"
                        component="span"
                        sx={{ lineHeight: 1.2, textAlign: "center" }}
                      >
                        {name}
                      </Typography>
                    </ButtonBase>
                  );
                })}
              </Box>
            </Box>
          ))}
        </Box>
        <FormControlLabel
          sx={{ mt: 1 }}
          control={
            <Checkbox
              checked={showAll}
              onChange={(event) => setShowAll(event.target.checked)}
            />
          }
          label="Show all production flows"
        />
        {!showAll && (
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} mt={1}>
            <TextField
              label="Output quantity"
              type="number"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              slotProps={{ htmlInput: { min: 1, step: 1 } }}
              error={!validCount}
              helperText={
                !validCount ? "Enter a whole number greater than zero." : " "
              }
            />
            {blueprint && (
              <>
                <FormControl sx={{ minWidth: 180 }}>
                  <InputLabel id="flow-blueprint-building">
                    Blueprint for
                  </InputLabel>
                  <Select
                    labelId="flow-blueprint-building"
                    label="Blueprint for"
                    value={blueprintBuilding}
                    onChange={(event) =>
                      setBlueprintBuilding(event.target.value as BuildingId)
                    }
                  >
                    {buildingDefinitions.map((building) => (
                      <MenuItem key={building.id} value={building.id}>
                        {building.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  select
                  label="Blueprint level"
                  value={blueprintLevel}
                  onChange={(event) =>
                    setBlueprintLevel(Number(event.target.value))
                  }
                  sx={{ minWidth: 150 }}
                >
                  {levelNumbers(
                    findCatalogBuilding(catalog, blueprintBuilding)
                  ).map((level) => (
                    <MenuItem key={level} value={level}>
                      Level {level}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            )}
          </Stack>
        )}
      </Paper>
      {showAll ? (
        <>
          <Typography color="text.secondary">
            Select an output below to explore its complete chain. Inputs shown
            are the union of each building&apos;s recipes; not every output
            needs every input.
          </Typography>
          <AllFlows catalog={catalog} onSelect={selectOutput} />
        </>
      ) : flow ? (
        <>
          <Alert severity="info">
            Amounts are proportional recipe requirements, including fractional
            intermediate resources; actual work orders may require rounding. PP
            discounts use the selected building levels. Construction costs and
            worksite production rates are not included. Settings apply to every
            occurrence of the same building type; different specialties may
            require multiple buildings.
          </Alert>
          <FlowBranch
            node={flow}
            settings={settings}
            onSettingsChange={setSettings}
          />
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Total base resources
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
              Combined raw and external inputs across all branches, including
              ores and magical resources. Intermediate products are excluded.
            </Typography>
            <Stack spacing={1}>
              {[...sumBaseResources(flow)]
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([name, amount]) => (
                  <Box
                    key={name}
                    display="flex"
                    alignItems="center"
                    justifyContent="space-between"
                    gap={2}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Box
                        component="img"
                        src={outputImageSrc(name)}
                        alt=""
                        sx={{ width: 32, height: 32, objectFit: "contain" }}
                      />
                      <Typography>{name}</Typography>
                    </Stack>
                    <Typography fontWeight="bold">
                      {formatNumber(amount)}
                    </Typography>
                  </Box>
                ))}
            </Stack>
          </Paper>
        </>
      ) : (
        <Alert severity="warning">
          Enter a valid output quantity to see the flow.
        </Alert>
      )}
    </Stack>
  );
}
