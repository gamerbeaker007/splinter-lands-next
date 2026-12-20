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
  buildingDefinitions,
  buildingImageSrc,
  productionImages,
  resourceImages,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import { blueprintIconUrl } from "@/lib/shared/resourceIcons";
import {
  roundQty,
  WORK_ORDER_MIN_QTY,
} from "@/lib/shared/buildings/work-order-estimate";
import {
  Alert,
  Box,
  Checkbox,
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

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(value);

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

export default function BuildingProductionCalculator({
  catalog,
}: {
  catalog: BuildingCatalog;
}) {
  const { productionItems } = catalog;
  const [buildingId, setBuildingId] = useState<BuildingId>("mill");
  const [affinityId, setAffinityId] = useState<AffinityId>("life");
  const [buildingLevel, setBuildingLevel] = useState(1);
  const [productNames, setProductNames] = useState(["Lathemeal"]);
  const [towerProduct, setTowerProduct] = useState<"research" | BuildingId>(
    "research"
  );
  const [blueprintLevel, setBlueprintLevel] = useState(1);
  const [quantity, setQuantity] = useState("1");
  const [plotPp, setPlotPp] = useState(() =>
    defaultPlotPp(findCatalogBuilding(catalog, buildingId))
  );

  const affinity = affinities.find((item) => item.id === affinityId)!;
  const building = findCatalogBuilding(catalog, buildingId);
  const isRunologyTower = buildingId === "runology-tower";
  const isBlueprintProduct = isRunologyTower && towerProduct !== "research";
  const towerBlueprints = isBlueprintProduct
    ? catalog.blueprints.filter((item) => item.target.building === towerProduct)
    : [];
  const blueprint = towerBlueprints.find(
    (item) => item.target.level === blueprintLevel
  );
  const selectedBlueprint =
    blueprint && blueprint.unlocksAt <= buildingLevel ? blueprint : undefined;
  const hasUnlockedBlueprint = towerBlueprints.some(
    (item) => item.unlocksAt <= buildingLevel
  );
  const blueprintTargets = buildingDefinitions.filter((definition) =>
    catalog.blueprints.some((item) => item.target.building === definition.id)
  );
  const selectedBlueprintBuilding = buildingDefinitions.find(
    (definition) => definition.id === towerProduct
  );
  const towerProductLabel =
    towerProduct === "research"
      ? "Research"
      : `${selectedBlueprintBuilding?.name ?? "Building"} Blueprint`;
  const count = Number(quantity);
  // SPL work orders take fractional quantities (up to 0.001), at least 1.
  const validCount =
    quantity.trim() !== "" &&
    Number.isFinite(count) &&
    count >= WORK_ORDER_MIN_QTY &&
    roundQty(count) === count;
  const plotRate = Number(plotPp);
  const validPlotRate = Number.isFinite(plotRate) && plotRate > 0;
  const isSpecializedBuilding = buildingId === "blast-furnace";
  const maxSpecialties = isSpecializedBuilding ? buildingLevel : 1;
  const products = productionItems.filter(
    (item) => item.building === buildingId && item.unlocksAt <= buildingLevel
  );
  const selectedProducts = productNames
    .map((name) => products.find((item) => item.name === name))
    .filter((item): item is (typeof products)[number] => item !== undefined);
  const millRecipe =
    buildingId === "mill"
      ? selectedProducts[0]?.recipes[affinityId]
      : undefined;
  const millFoodInput = millRecipe?.inputs[millRecipe.food.name];
  const discount = workOrderDiscount(building, buildingLevel);
  const requirements = new Map<string, number>();
  const addRequirement = (label: string, amount: number) =>
    requirements.set(label, (requirements.get(label) ?? 0) + amount * count);

  if (isBlueprintProduct) {
    if (selectedBlueprint) {
      const recipe = selectedBlueprint.recipes[affinityId];
      addRequirement("Production Points (PP)", recipe.pp * (1 - discount));
      addRequirement(recipe.food.name, recipe.food.amount);
      for (const [name, amount] of Object.entries(recipe.inputs)) {
        addRequirement(name, amount);
      }
    }
  } else {
    selectedProducts.forEach((product) => {
      const recipe = product.recipes[affinityId];
      addRequirement("Production Points (PP)", recipe.pp * (1 - discount));
      addRequirement(recipe.food.name, recipe.food.amount);
      for (const [name, amount] of Object.entries(recipe.inputs)) {
        addRequirement(
          name === recipe.food.name
            ? `${name} to produce ${product.name}`
            : name,
          amount
        );
      }
    });
  }
  const totalPp = requirements.get("Production Points (PP)") ?? 0;
  const resourceImage = (name: string) => {
    if (name.startsWith("Grain")) return resourceImages.Grain;
    return resourceImages[name] ?? productionImages[name] ?? building.image;
  };
  const productImage = (name: string) =>
    productionImages[name] ?? building.image;
  const requirementRows = [...requirements.entries()].filter(
    ([, amount]) => amount > 0
  );
  const resourceLabel = (name: string) =>
    name === "Production Points (PP)" && discount > 0
      ? `${name} (-${Math.round(discount * 100)}%)`
      : name;

  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Building production costs
      </Typography>
      <Typography color="text.secondary">
        Set building parameters to review work-order requirements and estimated
        production time. The Runology Tower produces Research and blueprints.
      </Typography>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          Parameters
        </Typography>
        <Box
          display="grid"
          gridTemplateColumns={{ xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }}
          gap={2}
        >
          <BuildingToggleGroup
            label="Building"
            value={buildingId}
            onChange={(nextBuilding) => {
              setBuildingId(nextBuilding);
              setPlotPp(
                defaultPlotPp(findCatalogBuilding(catalog, nextBuilding))
              );
              if (nextBuilding === "runology-tower") {
                setTowerProduct("research");
              }
              const firstProduct = productionItems.find(
                (item) =>
                  item.building === nextBuilding &&
                  item.unlocksAt <= buildingLevel
              );
              setProductNames(firstProduct ? [firstProduct.name] : []);
            }}
          />
          <FormControl fullWidth>
            <InputLabel id="production-level-label">
              {isRunologyTower ? "Runology Tower level" : "Building level"}
            </InputLabel>
            <Select
              labelId="production-level-label"
              label={
                isRunologyTower ? "Runology Tower level" : "Building level"
              }
              value={buildingLevel}
              renderValue={() => (
                <BuildingImageLabel
                  image={building.image}
                  label={`Level ${buildingLevel}`}
                  size={32}
                />
              )}
              onChange={(event) => {
                const nextLevel = Number(event.target.value);
                if (isRunologyTower) {
                  if (towerProduct !== "research") {
                    const targetBlueprints = catalog.blueprints.filter(
                      (item) => item.target.building === towerProduct
                    );
                    const available = targetBlueprints.filter(
                      (item) => item.unlocksAt <= nextLevel
                    );
                    const selected =
                      available.find(
                        (item) => item.target.level === blueprintLevel
                      ) ?? available[0];
                    if (selected) setBlueprintLevel(selected.target.level);
                  }
                  setBuildingLevel(nextLevel);
                  const availableProducts = productionItems.filter(
                    (item) =>
                      item.building === buildingId &&
                      item.unlocksAt <= nextLevel
                  );
                  setProductNames((selected) => {
                    const retained = selected.filter((name) =>
                      availableProducts.some((item) => item.name === name)
                    );
                    return retained.length > 0
                      ? retained
                      : availableProducts[0]
                        ? [availableProducts[0].name]
                        : [];
                  });
                  return;
                }
                const available = productionItems.filter(
                  (item) =>
                    item.building === buildingId && item.unlocksAt <= nextLevel
                );
                setBuildingLevel(nextLevel);
                setProductNames((selected) => {
                  const retained = selected.filter((name) =>
                    available.some((item) => item.name === name)
                  );
                  return retained.length > 0
                    ? retained
                    : available[0]
                      ? [available[0].name]
                      : [];
                });
              }}
            >
              {levelNumbers(building).map((level) => (
                <MenuItem key={level} value={level}>
                  <BuildingImageLabel
                    image={building.image}
                    label={`Level ${level}`}
                  />
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {buildingId !== "mill" && (
            <FormControl fullWidth>
              <InputLabel id="production-affinity-label">
                Plot affinity
              </InputLabel>
              <Select
                labelId="production-affinity-label"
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
          )}
          <TextField
            fullWidth
            type="number"
            label="Plot PP"
            value={plotPp}
            onChange={(event) => setPlotPp(event.target.value)}
            inputProps={{ min: 1, step: "any" }}
            error={!validPlotRate}
            helperText="Enter boosted PP per hour available to this building from its workers and applicable bonuses. Work-order level discounts are applied to the PP cost."
          />
        </Box>
        <BuildingLevelInfo level={building.levels[buildingLevel - 1]} />
        {buildingId === "mill" ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            Select one food output per simulation. Higher-level Mills can have
            multiple permanent specialties, but this calculator estimates one
            output at a time.
            {millRecipe && (
              <>
                {" "}
                Each unit uses {formatNumber(millRecipe.pp)} base PP and{" "}
                {formatNumber(millRecipe.food.amount)} {millRecipe.food.name}{" "}
                for workers
                {millFoodInput !== undefined && (
                  <>
                    {" "}
                    plus {formatNumber(millFoodInput)} {millRecipe.food.name} to
                    produce the food
                  </>
                )}
                .
              </>
            )}
          </Alert>
        ) : isSpecializedBuilding ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            A level {buildingLevel} {building.name} can specialize in up to{" "}
            {buildingLevel} output type{buildingLevel === 1 ? "" : "s"}. Each
            level adds one permanent specialty. The work-order requirements
            below show the selected outputs&apos; PP and materials.
          </Alert>
        ) : (
          <Alert severity="info" sx={{ mt: 2 }}>
            Production Points use the level {buildingLevel} work-order discount
            ({Math.round(discount * 100)}%). Resource and food inputs do not
            receive the discount. The selected plot affinity determines the
            required elemental food.
          </Alert>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          {isBlueprintProduct ? "Blueprint order" : "Work order"}
        </Typography>
        <Box
          display="grid"
          gridTemplateColumns={{ xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }}
          gap={2}
        >
          {isRunologyTower ? (
            <FormControl fullWidth>
              <InputLabel id="production-product-label">Product</InputLabel>
              <Select
                labelId="production-product-label"
                label="Product"
                value={towerProduct}
                renderValue={() => (
                  <BuildingImageLabel
                    image={
                      towerProduct === "research"
                        ? productionImages.Research
                        : (selectedBlueprintBuilding?.image ?? building.image)
                    }
                    label={towerProductLabel}
                    size={32}
                  />
                )}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "research") {
                    setTowerProduct("research");
                    return;
                  }
                  const target = blueprintTargets.find(
                    (item) => item.id === value
                  );
                  if (target) {
                    setTowerProduct(target.id);
                    const targetBlueprints = catalog.blueprints.filter(
                      (item) => item.target.building === target.id
                    );
                    const nextBlueprint =
                      targetBlueprints.find(
                        (item) =>
                          item.target.level === blueprintLevel &&
                          item.unlocksAt <= buildingLevel
                      ) ??
                      targetBlueprints.find(
                        (item) => item.unlocksAt <= buildingLevel
                      ) ??
                      targetBlueprints[0];
                    if (nextBlueprint) {
                      setBlueprintLevel(nextBlueprint.target.level);
                    }
                  }
                }}
              >
                <MenuItem value="research">
                  <BuildingImageLabel
                    image={productionImages.Research}
                    label="Research"
                  />
                </MenuItem>
                {blueprintTargets.map((target) => (
                  <MenuItem key={target.id} value={target.id}>
                    <BuildingImageLabel
                      image={target.image}
                      label={`${target.name} Blueprint`}
                    />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          ) : (
            <FormControl fullWidth>
              <InputLabel id="production-product-label">
                {isSpecializedBuilding
                  ? `Specialties (up to ${maxSpecialties})`
                  : "Product"}
              </InputLabel>
              <Select
                labelId="production-product-label"
                label={
                  isSpecializedBuilding
                    ? `Specialties (up to ${maxSpecialties})`
                    : "Product"
                }
                multiple={isSpecializedBuilding}
                value={
                  isSpecializedBuilding
                    ? productNames
                    : (selectedProducts[0]?.name ?? "")
                }
                renderValue={() => (
                  <Box display="flex" alignItems="center" gap={1} minWidth={0}>
                    {selectedProducts.slice(0, 3).map((item) => (
                      <Box
                        key={item.name}
                        component="img"
                        src={buildingImageSrc(productImage(item.name))}
                        alt=""
                        aria-hidden="true"
                        sx={{ width: 32, height: 32, objectFit: "contain" }}
                      />
                    ))}
                    <Typography variant="body2" noWrap>
                      {selectedProducts.map((item) => item.name).join(", ")}
                    </Typography>
                  </Box>
                )}
                onChange={(event) => {
                  if (!isSpecializedBuilding) {
                    setProductNames([event.target.value as string]);
                    return;
                  }
                  const selected = event.target.value as string[];
                  if (selected.length <= maxSpecialties) {
                    setProductNames(selected);
                  }
                }}
              >
                {products.map((item) => (
                  <MenuItem key={item.name} value={item.name}>
                    {isSpecializedBuilding && (
                      <Checkbox checked={productNames.includes(item.name)} />
                    )}
                    <BuildingImageLabel
                      image={productImage(item.name)}
                      label={item.name}
                    />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
          {isBlueprintProduct && (
            <FormControl fullWidth>
              <InputLabel id="blueprint-level-label">
                Blueprint level
              </InputLabel>
              <Select
                labelId="blueprint-level-label"
                label="Blueprint level"
                value={blueprintLevel}
                renderValue={() => (
                  <BuildingImageLabel
                    image={blueprintIconUrl(blueprintLevel)}
                    label={`Level ${blueprintLevel}`}
                    size={32}
                  />
                )}
                onChange={(event) =>
                  setBlueprintLevel(Number(event.target.value))
                }
              >
                {towerBlueprints.map((item) => (
                  <MenuItem
                    key={item.target.level}
                    value={item.target.level}
                    disabled={item.unlocksAt > buildingLevel}
                  >
                    <BuildingImageLabel
                      image={blueprintIconUrl(item.target.level)}
                      label={`Level ${item.target.level}`}
                    />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
          {isBlueprintProduct && !hasUnlockedBlueprint && (
            <Alert severity="warning" sx={{ gridColumn: "1 / -1" }}>
              A level {buildingLevel} Runology Tower cannot produce{" "}
              {towerProductLabel}. Increase the Tower level or select Research.
            </Alert>
          )}
          <TextField
            fullWidth
            type="number"
            label={
              isBlueprintProduct
                ? "Number of blueprints"
                : isSpecializedBuilding
                  ? "Quantity per selected specialty"
                  : "Work order quantity"
            }
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            inputProps={{ min: WORK_ORDER_MIN_QTY, step: 0.001 }}
            error={!validCount}
            helperText={
              !validCount
                ? `Enter at least ${WORK_ORDER_MIN_QTY}, with up to 3 decimals (e.g. 1.112).`
                : ""
            }
          />
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
          Required resources
        </Typography>
        {requirementRows.length > 0 && validCount ? (
          <Stack spacing={1}>
            {requirementRows.map(([name, amount]) => (
              <Box
                key={name}
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                gap={2}
              >
                <BuildingImageLabel
                  image={resourceImage(name)}
                  label={resourceLabel(name)}
                />
                <Typography fontWeight="bold">
                  {formatNumber(amount)}
                </Typography>
              </Box>
            ))}
          </Stack>
        ) : (
          <Alert severity="warning">
            {isBlueprintProduct
              ? "Choose an available blueprint building and level to calculate its production costs."
              : "Select an output and enter a valid quantity to calculate inputs."}
          </Alert>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Box>
            <Typography variant="h6" gutterBottom>
              Output
            </Typography>
            {isBlueprintProduct ? (
              selectedBlueprint && validCount ? (
                <Box
                  display="flex"
                  alignItems="center"
                  justifyContent="space-between"
                  gap={2}
                >
                  <BuildingImageLabel
                    image={blueprintIconUrl(selectedBlueprint.target.level)}
                    label={selectedBlueprint.name}
                    size={48}
                  />
                  <Typography fontWeight="bold">
                    × {formatNumber(count)}
                  </Typography>
                </Box>
              ) : (
                <Alert severity="warning">
                  Choose an available blueprint and enter a valid quantity.
                </Alert>
              )
            ) : selectedProducts.length > 0 && validCount ? (
              <Stack spacing={1}>
                {selectedProducts.map((item) => (
                  <Box
                    key={item.name}
                    display="flex"
                    alignItems="center"
                    justifyContent="space-between"
                    gap={2}
                  >
                    <BuildingImageLabel
                      image={productImage(item.name)}
                      label={item.name}
                      size={48}
                    />
                    <Typography fontWeight="bold">
                      × {formatNumber(count)}
                    </Typography>
                  </Box>
                ))}
                {isSpecializedBuilding && (
                  <Typography variant="body2" color="text.secondary">
                    {selectedProducts.length} of {maxSpecialties} specialty
                    slots selected
                  </Typography>
                )}
              </Stack>
            ) : (
              <Alert severity="warning">
                Select at least one output and enter a valid quantity.
              </Alert>
            )}
          </Box>
          <Box sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
            <Typography variant="h6">Estimated production time</Typography>
            <Typography variant="h5" color="primary.main" my={1}>
              {validCount &&
              validPlotRate &&
              (isBlueprintProduct
                ? Boolean(selectedBlueprint)
                : selectedProducts.length > 0)
                ? formatDuration(totalPp / plotRate)
                : "Enter valid inputs"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {validPlotRate
                ? `${formatNumber(totalPp)} PP ÷ ${formatNumber(plotRate)} boosted PP/hour. Estimate assumes continuous production and excludes time spent waiting in the building queue.`
                : "Enter a positive boosted Plot PP/hour value to calculate the estimate."}
            </Typography>
          </Box>
        </Stack>
      </Paper>

      <Typography variant="body2" color="text.secondary">
        {isRunologyTower
          ? "The Runology Tower produces Research and building blueprints; its level determines which blueprints are available. "
          : "Mill workers are fed Grain, while other buildings use the selected affinity's food. "}
        <MuiLink
          href={
            isRunologyTower
              ? "https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/structures-and-resources/buildings/blueprints#how-do-you-get-blueprints"
              : "https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/misc/refined-resource-production-costs"
          }
          target="_blank"
          rel="noreferrer"
        >
          {isRunologyTower
            ? "Blueprint production reference"
            : "Refined resource costs"}
        </MuiLink>
        {!isRunologyTower && (
          <>
            {" · "}
            <MuiLink
              href="https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/misc/item-production-costs"
              target="_blank"
              rel="noreferrer"
            >
              Item production costs
            </MuiLink>
            {" · "}
            <MuiLink
              href="https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/plot-and-resource-management/elemental-affinities"
              target="_blank"
              rel="noreferrer"
            >
              Elemental affinities
            </MuiLink>
          </>
        )}
      </Typography>
    </Stack>
  );
}
