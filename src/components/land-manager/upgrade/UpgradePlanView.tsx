"use client";

import { formatHours, formatNumber } from "@/lib/formatters";
import { buildingDefinitions } from "@/lib/shared/buildings/building-data";
import {
  upgradeChecklist,
  type CraftStep,
  type UpgradePlan,
} from "@/lib/shared/buildings/upgrade-plan";
import { ExpandMore } from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  AlertTitle,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import { useState, type ReactNode } from "react";
import BuildingImageLabel from "@/components/buildings/BuildingImageLabel";
import OverrideField from "./OverrideField";
import ResourceName from "./ResourceName";

interface Props {
  plan: UpgradePlan;
  buildingName: string;
  /** Image file name, as `buildingDefinitions` lists it. */
  buildingImage: string;
  currentLevel: number;
  targetLevel: number;
  haveRates: boolean;
  /** The market search, drawn above the resources to collect. */
  market?: ReactNode;
  /** Simulate another PP per hour for a producer (null restores it). */
  onPpOverride: (producerKey: string, value: number | null) => void;
  /** Simulate another net per hour for a resource (null restores it). */
  onRateOverride: (resource: string, value: number | null) => void;
  overrideCount: number;
  onResetOverrides: () => void;
}

const buildingName = (id: string) =>
  buildingDefinitions.find((definition) => definition.id === id)?.name ?? id;

const hours = (value: number | null, unknown = "unknown") =>
  value === null ? unknown : formatHours(value);

function bottleneckText(bottleneck: UpgradePlan["times"]["bottleneck"]) {
  if (!bottleneck) return "Collecting and work orders overlap.";
  return bottleneck.kind === "harvest"
    ? `Slowest part: collecting ${bottleneck.resource} (${formatHours(bottleneck.hours)}); the work orders run in between.`
    : `Slowest part: the work orders on ${bottleneck.producer} (${formatHours(bottleneck.hours)}); collecting runs in between.`;
}

function Section({
  title,
  subtitle,
  children,
  defaultExpanded = true,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  defaultExpanded?: boolean;
}) {
  return (
    <Accordion
      variant="outlined"
      disableGutters
      defaultExpanded={defaultExpanded}
    >
      <AccordionSummary expandIcon={<ExpandMore />}>
        <Typography fontWeight="bold">{title}</Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ ml: 2 }}>
            {subtitle}
          </Typography>
        )}
      </AccordionSummary>
      <AccordionDetails sx={{ overflowX: "auto" }}>{children}</AccordionDetails>
    </Accordion>
  );
}

function Progress({ held, required }: { held: number; required: number }) {
  const pct = required > 0 ? Math.min(100, (held / required) * 100) : 100;
  return (
    <Tooltip title={`${formatNumber(pct, { maximumFractionDigits: 0 })}% held`}>
      <LinearProgress
        variant="determinate"
        value={pct}
        color={pct >= 100 ? "success" : "primary"}
        sx={{ minWidth: 60, height: 6, borderRadius: 3 }}
      />
    </Tooltip>
  );
}

function EstimateChip({ step }: { step: CraftStep }) {
  if (step.producer.kind === "owned") {
    return (
      <Chip
        size="small"
        color="success"
        variant="outlined"
        label="Your building"
      />
    );
  }
  if (step.producer.kind === "market") {
    return (
      <Chip
        size="small"
        color="info"
        variant="outlined"
        label={`Market · ${formatNumber(step.producer.rentPercent * 100, { maximumFractionDigits: 1 })}% rent`}
      />
    );
  }
  return (
    <Chip size="small" color="warning" variant="outlined" label="Default PP" />
  );
}

function StepsTable({
  steps,
  onPpOverride,
}: {
  steps: CraftStep[];
  onPpOverride: Props["onPpOverride"];
}) {
  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Make</TableCell>
          <TableCell>Inputs</TableCell>
          <TableCell>Building</TableCell>
          <TableCell align="right">PP/h</TableCell>
          <TableCell align="right">Orders</TableCell>
          <TableCell align="right">Time</TableCell>
          <TableCell>Estimate</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {steps.map((step) => (
          <TableRow key={step.item}>
            <TableCell>
              <ResourceName name={step.item} />
              <Typography variant="caption" color="text.secondary">
                {formatNumber(step.quantity)} of {formatNumber(step.required)}{" "}
                needed
                {step.orderQuantity !== step.quantity &&
                  ` · order ${formatNumber(step.orderQuantity)} (${step.producer.rentPercent > 0 ? "tax + rent" : "10% tax"})`}
              </Typography>
            </TableCell>
            <TableCell>
              {Object.entries(step.inputs).map(([name, amount]) => (
                <Typography key={name} variant="body2" noWrap>
                  {formatNumber(amount)} {name}
                </Typography>
              ))}
            </TableCell>
            <TableCell>
              <Typography variant="body2">{step.producer.label}</Typography>
              <Typography variant="caption" color="text.secondary">
                {formatNumber(step.pp, { maximumFractionDigits: 0 })} PP
                {step.producer.ppDiscount > 0
                  ? ` (after ${formatNumber(step.producer.ppDiscount * 100)}% level discount)`
                  : ""}
              </Typography>
            </TableCell>
            <TableCell align="right">
              <OverrideField
                value={
                  step.producer.ppPerHour > 0 ? step.producer.ppPerHour : null
                }
                original={
                  step.producer.basePpPerHour > 0
                    ? step.producer.basePpPerHour
                    : null
                }
                overridden={step.producer.ppOverridden}
                onChange={(value) => onPpOverride(step.producer.key, value)}
                unit="PP/h"
                min={1}
                ariaLabel={`PP per hour of ${step.producer.label}`}
              />
            </TableCell>
            <TableCell align="right">{step.orders}</TableCell>
            <TableCell align="right">
              {hours(step.hours)}
              {step.producer.waitHours > 0 && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  noWrap
                >
                  + {formatHours(step.producer.waitHours)} queue
                </Typography>
              )}
            </TableCell>
            <TableCell>
              <EstimateChip step={step} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function UpgradePlanView({
  plan,
  buildingName: name,
  buildingImage,
  currentLevel,
  targetLevel,
  haveRates,
  market,
  onPpOverride,
  onRateOverride,
  overrideCount,
  onResetOverrides,
}: Props) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const { times } = plan;
  const processing = [...plan.steps]
    .filter((step) => !step.isBlueprint)
    .sort((a, b) => b.depth - a.depth);
  const blueprints = plan.steps.filter((step) => step.isBlueprint);
  const lines = [...plan.crafted, ...plan.base];
  const totalRequired = lines.length;
  const covered = lines.filter((line) => line.remaining <= 0).length;
  const checklist = upgradeChecklist(plan, name);

  return (
    <Stack spacing={2}>
      {/* A. Summary */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={3}>
          <Box>
            <BuildingImageLabel
              image={buildingImage}
              label={`${name}: level ${currentLevel} → ${targetLevel}`}
              size={48}
            />
          </Box>
          <Stack spacing={0.5} sx={{ flexGrow: 1 }}>
            <Typography variant="body2">
              {plan.levels.length} level{plan.levels.length === 1 ? "" : "s"},{" "}
              {totalRequired} resources and items, {covered} fully held,{" "}
              {plan.steps.length} work order step
              {plan.steps.length === 1 ? "" : "s"} to run.
            </Typography>
            <Typography variant="h6">
              {times.totalHours === null
                ? "Overall time: can't be estimated (see below)"
                : `Overall time: about ${formatHours(times.totalHours)}`}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {bottleneckText(times.bottleneck)} Then the construction (see the
              time breakdown).
            </Typography>
          </Stack>
        </Stack>
      </Paper>

      {overrideCount > 0 && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={onResetOverrides}>
              Reset all
            </Button>
          }
        >
          Simulation: {overrideCount} PP/h or net /h value
          {overrideCount === 1 ? " is" : "s are"} overridden (orange). The times
          below use them, not your real numbers.
        </Alert>
      )}

      {plan.missingProducers.length > 0 && (
        <Alert severity="warning">
          <AlertTitle>Buildings you don&apos;t have</AlertTitle>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {plan.missingProducers.map((missing) => {
              const onMarket = missing.items.filter((item) =>
                plan.steps.some(
                  (step) =>
                    step.item === item && step.producer.kind === "market"
                )
              );
              const fallback = missing.items.filter(
                (item) => !onMarket.includes(item)
              );
              const fallbackText =
                missing.defaultPpPerHour === null
                  ? "no default PP is known, so it can't be timed"
                  : `timed at the default PP of ${formatNumber(missing.defaultPpPerHour, { maximumFractionDigits: 0 })} PP/h (the level's base PP cap)`;
              const which = (items: string[]) =>
                items.length === missing.items.length
                  ? ""
                  : `${items.join(", ")}: `;
              return (
                <li key={`${missing.building}:${missing.minimumLevel}`}>
                  <strong>{missing.items.join(", ")}</strong> needs a{" "}
                  {buildingName(missing.building)}
                  {missing.minimumLevel > 1
                    ? ` level ${missing.minimumLevel}+`
                    : ""}
                  {missing.ownedButUnfit
                    ? " (none of yours can make it)"
                    : " (you don't own one)"}
                  {" — "}
                  {[
                    onMarket.length > 0 &&
                      `${which(onMarket)}rented from the market (below)`,
                    fallback.length > 0 && `${which(fallback)}${fallbackText}`,
                  ]
                    .filter(Boolean)
                    .join("; ")}
                  .
                </li>
              );
            })}
          </Box>
        </Alert>
      )}

      {market}

      {/* B. Worksite resources */}
      <Section
        title="Resources to collect"
        subtitle={`Longest: ${hours(times.harvestHours, haveRates ? "can't be estimated" : "unknown")}`}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Resource</TableCell>
              <TableCell>Source</TableCell>
              <TableCell align="right">Needed</TableCell>
              <TableCell align="right">Held</TableCell>
              <TableCell />
              <TableCell align="right">Still needed</TableCell>
              <TableCell align="right">Net /h</TableCell>
              <TableCell align="right">Time</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {plan.base.map((line) => (
              <TableRow key={line.name}>
                <TableCell>
                  <ResourceName name={line.name} />
                </TableCell>
                <TableCell>{line.source}</TableCell>
                <TableCell align="right">
                  {formatNumber(line.required)}
                </TableCell>
                <TableCell align="right">
                  {formatNumber(line.inventory)}
                </TableCell>
                <TableCell>
                  <Progress held={line.inventory} required={line.required} />
                </TableCell>
                <TableCell align="right">
                  {formatNumber(line.remaining)}
                </TableCell>
                <TableCell align="right">
                  {line.name === "DEC" ? (
                    "—"
                  ) : (
                    <OverrideField
                      value={line.ratePerHour}
                      original={line.baseRatePerHour}
                      overridden={line.rateOverridden}
                      onChange={(value) => onRateOverride(line.name, value)}
                      unit="net /h"
                      ariaLabel={`Net per hour of ${line.name}`}
                    />
                  )}
                </TableCell>
                <TableCell align="right">
                  {line.remaining <= 0
                    ? "held"
                    : line.hours === null
                      ? line.ratePerHour === null
                        ? "unknown"
                        : line.ratePerHour < 0
                          ? "used up faster than made"
                          : "not produced"
                      : formatHours(line.hours)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Typography variant="caption" color="text.secondary">
          Net /h is what your worksites produce after tax, less what they
          consume (as the player overview&apos;s region net), ores split at the
          minimum-case estimate. Tax your Castles and Keeps collect is not per
          hour, so it isn&apos;t counted: a bonus on top. Worksites produce at
          the same time, so the longest one sets the collection time. Change a
          Net /h to simulate upgraded worksites.
        </Typography>
      </Section>

      {/* C. Processing */}
      <Section
        title="Processing and crafting"
        subtitle={`${processing.length} step${processing.length === 1 ? "" : "s"} · ${hours(times.processingHours)} in total`}
      >
        {processing.length === 0 ? (
          <Typography variant="body2">Everything is held already.</Typography>
        ) : (
          <StepsTable steps={processing} onPpOverride={onPpOverride} />
        )}
        <Typography variant="caption" color="text.secondary">
          Inputs first (top to bottom). Each item uses your fastest building
          that can make it. Change a PP/h to simulate a stronger building; it
          applies to every order on that building.
        </Typography>
      </Section>

      {/* D. Blueprints */}
      <Section
        title="Blueprints"
        subtitle={
          blueprints.length === 0
            ? "all held"
            : `${blueprints.length} to craft · ${hours(times.blueprintHours)}`
        }
      >
        {plan.crafted
          .filter((line) => line.isBlueprint)
          .map((line) => (
            <Stack
              key={line.name}
              direction="row"
              spacing={2}
              alignItems="center"
              mb={1}
            >
              <ResourceName name={line.name} />
              <Chip
                size="small"
                label={line.remaining > 0 ? "to craft" : "held"}
                color={line.remaining > 0 ? "default" : "success"}
              />
            </Stack>
          ))}
        {blueprints.length > 0 && (
          <StepsTable steps={blueprints} onPpOverride={onPpOverride} />
        )}
      </Section>

      {/* E. Construction */}
      <Section
        title="Building upgrade"
        subtitle={hours(times.constructionHours)}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Level</TableCell>
              <TableCell>Materials</TableCell>
              <TableCell>Blueprint</TableCell>
              <TableCell align="right">Construction PP</TableCell>
              <TableCell align="right">Time</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {plan.levels.map((level) => (
              <TableRow key={level.to}>
                <TableCell>
                  {level.from} → {level.to}
                </TableCell>
                <TableCell>
                  {Object.entries(level.materials).map(([item, amount]) => (
                    <Typography key={item} variant="body2" noWrap>
                      {formatNumber(amount)} {item}
                    </Typography>
                  ))}
                </TableCell>
                <TableCell>{level.blueprint ?? "—"}</TableCell>
                <TableCell align="right">
                  {formatNumber(level.constructionPp)}
                </TableCell>
                <TableCell align="right">{hours(level.hours)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Typography variant="caption" color="text.secondary">
          Construction time is the level&apos;s PP at the building&apos;s
          current PP per hour (its staked workers); levels are built one after
          another.
        </Typography>
      </Section>

      {/* F. Time */}
      <Section title="Time breakdown" subtitle={hours(times.totalHours)}>
        <Table size="small" sx={{ maxWidth: 520 }}>
          <TableBody>
            {(
              [
                ["Collect resources (longest worksite)", times.harvestHours],
                ["Processing work orders (sum)", times.processingHours],
                ["Blueprint work orders (sum)", times.blueprintHours],
                ...times.producerLoads.map(
                  (load) =>
                    [`· ${load.label}`, load.hours] as [string, number | null]
                ),
                ["Work orders: the busiest building", times.craftingHours],
                [
                  "Before construction: the slower of collecting and work orders",
                  times.harvestHours === null || times.craftingHours === null
                    ? null
                    : Math.max(times.harvestHours, times.craftingHours),
                ],
                ["Building upgrade", times.constructionHours],
              ] as [string, number | null][]
            ).map(([label, value]) => (
              <TableRow key={label}>
                <TableCell>{label}</TableCell>
                <TableCell align="right">{hours(value)}</TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell sx={{ fontWeight: "bold" }}>
                Overall estimate
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: "bold" }}>
                {hours(times.totalHours, "can't be estimated")}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        {times.incomplete.length > 0 && (
          <Alert severity="info" sx={{ mt: 1 }}>
            {times.incomplete.map((reason) => (
              <div key={reason}>{reason}</div>
            ))}
          </Alert>
        )}
        <Typography
          variant="body2"
          color="text.secondary"
          component="div"
          mt={1}
        >
          Assumptions:
          <ul style={{ margin: 0 }}>
            <li>
              Overall = the slower of collecting and the work orders, then the
              construction. Work orders start on what you hold and what comes
              in, and refined items are made while the rest is still being
              collected, so the two overlap.
            </li>
            <li>
              Work orders: different buildings run at the same time, one
              building runs its orders in turn (its queue wait first, for a
              rented one). The last batch made from the last resources to come
              in is not added, so the real time is a bit longer.
            </li>
            <li>
              Resources are summed over all your regions; moving them costs the
              5% transport fee, which is not added.
            </li>
            <li>
              Every order is sized to cover the 10% kingdom tax (and the rent on
              a rented building), so its inputs are for the larger order. The 5%
              transport fee for output sent to another region is not added.
            </li>
            <li>
              Tax your Castles and Keeps collect is not counted as income: it is
              only paid when the other players in the region or tract harvest,
              and when (or if) they do is unknown. Net /h is your worksites
              only; collected tax is a bonus on top.
            </li>
            <li>No Time Crystals are used.</li>
          </ul>
        </Typography>
      </Section>

      {/* G. Checklist */}
      <Section
        title="Checklist"
        subtitle={`${done.size} of ${checklist.length} done`}
      >
        <Stack>
          {checklist.map((item) => (
            <FormControlLabel
              key={item.id}
              control={
                <Checkbox
                  size="small"
                  checked={done.has(item.id)}
                  onChange={() =>
                    setDone((prev) => {
                      const next = new Set(prev);
                      if (next.has(item.id)) next.delete(item.id);
                      else next.add(item.id);
                      return next;
                    })
                  }
                />
              }
              label={
                <Typography
                  variant="body2"
                  sx={{
                    textDecoration: done.has(item.id) ? "line-through" : "none",
                  }}
                >
                  {item.label}
                </Typography>
              }
            />
          ))}
        </Stack>
      </Section>
    </Stack>
  );
}
