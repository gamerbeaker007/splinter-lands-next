"use client";

import BuildingImageLabel from "@/components/buildings/BuildingImageLabel";
import BuildingLevelInfo from "@/components/buildings/BuildingLevelInfo";
import {
  affinities,
  buildings,
  productionDiscount,
  productionImages,
  productionItems,
  resourceImages,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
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

export default function BuildingProductionCalculator() {
  const [buildingId, setBuildingId] = useState<BuildingId>("mill");
  const [affinityId, setAffinityId] = useState<AffinityId>("life");
  const [buildingLevel, setBuildingLevel] = useState(1);
  const [productNames, setProductNames] = useState(["Lathemeal"]);
  const [quantity, setQuantity] = useState("1");
  const [plotPp, setPlotPp] = useState("20000");

  const affinity = affinities.find((item) => item.id === affinityId)!;
  const building = buildings.find((item) => item.id === buildingId)!;
  const count = Number(quantity);
  const validCount = Number.isSafeInteger(count) && count > 0;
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
  const discount = productionDiscount[buildingLevel - 1];
  const requirements = new Map<string, number>();

  selectedProducts.forEach((product) => {
    for (const [key, amount] of Object.entries(product.costs)) {
      let label = key;
      if (key === "elementalFood") label = affinity.food;
      if (key === "elementalStone") label = affinity.stone;
      if (key === "Grain (refining)") {
        label = `Grain to produce ${product.name}`;
      }
      if (key === "magicalResource") {
        if (!affinity.magicalResource) continue;
        label = affinity.magicalResource;
      }

      const neutralResearchEssence =
        key === "Essence" &&
        buildingId === "runology-tower" &&
        affinityId === "neutral";
      const inputAmount = neutralResearchEssence ? amount * 2 : amount;
      const totalAmount =
        key === "pp"
          ? inputAmount * (1 - discount) * count
          : inputAmount * count;
      const requirementLabel =
        label === "pp" ? "Production Points (PP)" : label;
      requirements.set(
        requirementLabel,
        (requirements.get(requirementLabel) ?? 0) + totalAmount
      );
    }
  });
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
        Set building parameters, enter a work order, and review its resource
        requirements and estimated production time.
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
          <FormControl fullWidth>
            <InputLabel id="production-building-label">Building</InputLabel>
            <Select
              labelId="production-building-label"
              label="Building"
              value={buildingId}
              renderValue={() => (
                <BuildingImageLabel
                  image={building.image}
                  label={building.name}
                  size={32}
                />
              )}
              onChange={(event) => {
                const nextBuilding = event.target.value as BuildingId;
                setBuildingId(nextBuilding);
                const firstProduct = productionItems.find(
                  (item) =>
                    item.building === nextBuilding &&
                    item.unlocksAt <= buildingLevel
                );
                setProductNames(firstProduct ? [firstProduct.name] : []);
              }}
            >
              {buildings.map((item) => (
                <MenuItem key={item.id} value={item.id}>
                  <BuildingImageLabel image={item.image} label={item.name} />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl fullWidth>
            <InputLabel id="production-level-label">Building level</InputLabel>
            <Select
              labelId="production-level-label"
              label="Building level"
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
              {[1, 2, 3, 4, 5].map((level) => (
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
        <BuildingLevelInfo level={buildingLevel} />
        {buildingId === "mill" ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            Select one food output per simulation. Higher-level Mills can have
            multiple permanent specialties, but this calculator estimates one
            output at a time. Each unit uses 400 base PP, plus 5 Grain for
            workers and 10 Grain to produce the food.
          </Alert>
        ) : isSpecializedBuilding ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            A level {buildingLevel} {building.name} can specialize in up to{" "}
            {buildingLevel} output type{buildingLevel === 1 ? "" : "s"}. Each
            level adds one permanent specialty. Every elemental stone output
            uses 2,000 base PP per unit.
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
          Work order
        </Typography>
        <Box
          display="grid"
          gridTemplateColumns={{ xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }}
          gap={2}
        >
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
                      src={`/images/buildings/${productImage(item.name)}`}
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
          <TextField
            fullWidth
            type="number"
            label={
              isSpecializedBuilding
                ? "Quantity per selected specialty"
                : "Work order quantity"
            }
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
            Select an output and enter a valid quantity to calculate inputs.
          </Alert>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Box>
            <Typography variant="h6" gutterBottom>
              Output
            </Typography>
            {selectedProducts.length > 0 && validCount ? (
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
              {validCount && validPlotRate && selectedProducts.length > 0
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
        Mill workers are fed Grain, while other buildings use the selected
        affinity&apos;s food.{" "}
        <MuiLink
          href="https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/misc/refined-resource-production-costs"
          target="_blank"
          rel="noreferrer"
        >
          Refined resource costs
        </MuiLink>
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
      </Typography>
    </Stack>
  );
}
