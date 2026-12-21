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
  Box,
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
import ResourceName from "./ResourceName";

interface Props {
  plan: UpgradePlan;
  buildingName: string;
  /** Image file name, as `buildingDefinitions` lists it. */
  buildingImage: string;
  currentLevel: number;
  targetLevel: number;
  haveRates: boolean;
}

const buildingName = (id: string) =>
  buildingDefinitions.find((definition) => definition.id === id)?.name ?? id;

const hours = (value: number | null, unknown = "unknown") =>
  value === null ? unknown : formatHours(value);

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
  return step.producer.kind === "owned" ? (
    <Chip
      size="small"
      color="success"
      variant="outlined"
      label="Your building"
    />
  ) : (
    <Chip size="small" color="warning" variant="outlined" label="Default PP" />
  );
}

function StepsTable({ steps }: { steps: CraftStep[] }) {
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
              {step.producer.ppPerHour > 0
                ? formatNumber(step.producer.ppPerHour, {
                    maximumFractionDigits: 0,
                  })
                : "—"}
            </TableCell>
            <TableCell align="right">{step.orders}</TableCell>
            <TableCell align="right">{hours(step.hours)}</TableCell>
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
              Collection, then work orders, then construction (estimate; see the
              time breakdown).
            </Typography>
          </Stack>
        </Stack>
      </Paper>

      {plan.missingProducers.map((missing) => (
        <Alert
          key={`${missing.building}:${missing.minimumLevel}`}
          severity="warning"
        >
          {missing.ownedButUnfit
            ? `None of your ${buildingName(missing.building)} buildings can make `
            : `You don't own a ${buildingName(missing.building)} to make `}
          {missing.items.join(", ")}
          {missing.minimumLevel > 1
            ? ` (needs level ${missing.minimumLevel}+)`
            : ""}
          .{" "}
          {missing.defaultPpPerHour === null
            ? "No default PP is known for it, so these steps can't be timed."
            : `The time assumes a rented one at the default PP of ${formatNumber(missing.defaultPpPerHour, { maximumFractionDigits: 0 })} PP/h (the level's base PP cap); its construction is not included.`}
        </Alert>
      ))}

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
                  {line.ratePerHour === null
                    ? "—"
                    : formatNumber(line.ratePerHour)}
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
          consume (the Production page&apos;s numbers), ores split at the
          minimum-case estimate. Worksites produce at the same time, so the
          longest one sets the collection time.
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
          <StepsTable steps={processing} />
        )}
        <Typography variant="caption" color="text.secondary">
          Inputs first (top to bottom). Each item uses your fastest building
          that can make it.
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
        {blueprints.length > 0 && <StepsTable steps={blueprints} />}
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
                [
                  "All work orders, run in parallel where possible",
                  times.craftingHours,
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
              Overall = collection + work orders + construction, one after
              another. Work orders can start on resources you already hold, so
              the real time is usually shorter.
            </li>
            <li>
              Work orders: an item&apos;s inputs are made first; at each step
              different buildings run at the same time, one building runs its
              orders in turn. Queue waits for other players&apos; orders and
              renting are not included.
            </li>
            <li>
              Resources are summed over all your regions; moving them costs the
              5% transport fee, which is not added.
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
