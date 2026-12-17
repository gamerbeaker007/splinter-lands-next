"use client";

import {
  DeedAttributeIcon,
  ResourceIcon,
  WorksiteIcon,
} from "@/components/planning/deed-optimization/OptimizationIcons";
import { formatCompactNumber, formatFixed } from "@/lib/formatters";
import {
  DeedOptimization,
  isOptimizable,
  WorksiteOption,
} from "@/lib/shared/deedOptimization";
import {
  getLandManagerProductionLink,
  getManageLinkPlot,
  getPlannerLink,
} from "@/lib/utils/deedUtil";
import { ResourceWithDEC } from "@/types/productionInfo";
import {
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { GrPlan } from "react-icons/gr";
import { RiPlantLine } from "react-icons/ri";

/** Opens in a new tab, icon only, with its purpose on hover. */
function LinkIcon({
  href,
  title,
  children,
}: {
  href: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip title={title}>
      <IconButton
        size="small"
        component="a"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={title}
      >
        {children}
      </IconButton>
    </Tooltip>
  );
}

const decColor = (value: number) =>
  value > 0 ? "success.main" : value < 0 ? "error.main" : "text.secondary";

function ResourceRows({
  title,
  rows,
}: {
  title: string;
  rows: ResourceWithDEC[];
}) {
  if (rows.length === 0) return null;
  return (
    <Box>
      <Typography variant="caption" fontWeight="bold">
        {title}
      </Typography>
      {rows.map((row) => (
        <Stack
          key={row.resource}
          direction="row"
          spacing={1}
          alignItems="center"
        >
          <ResourceIcon resource={row.resource} size={14} />
          <Typography variant="caption">
            {formatCompactNumber(row.amount)} /h ≈{" "}
            {formatFixed(row.sellPriceDEC, 3)} DEC
          </Typography>
        </Stack>
      ))}
    </Box>
  );
}

function OptionTile({
  option,
  current,
  isBest,
}: {
  option: WorksiteOption;
  current: WorksiteOption;
  isBest: boolean;
}) {
  const diff = option.netDEC - current.netDEC;
  return (
    <Tooltip
      title={
        <Stack spacing={0.5}>
          <Typography variant="body2" fontWeight="bold">
            {option.worksite}
          </Typography>
          <Typography variant="caption">
            Harvest PP: {formatCompactNumber(option.harvestPP)}
          </Typography>
          <ResourceRows title="Produces (after tax)" rows={option.produce} />
          <ResourceRows title="Consumes" rows={option.consume} />
        </Stack>
      }
    >
      <Box
        sx={{
          border: 2,
          borderColor: isBest
            ? "success.main"
            : option.isCurrent
              ? "primary.main"
              : "divider",
          borderRadius: 2,
          p: 1,
          minWidth: 130,
          opacity: option.isCurrent || diff > 0 ? 1 : 0.7,
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <WorksiteIcon worksite={option.worksite} size={28} />
          <Stack direction="row" spacing={0.25}>
            {option.produce.map((row) => (
              <ResourceIcon key={row.resource} resource={row.resource} />
            ))}
          </Stack>
        </Stack>
        <Typography
          variant="body2"
          fontWeight="bold"
          color={decColor(option.netDEC)}
        >
          {formatFixed(option.netDEC, 3)} DEC/h
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {option.isCurrent
            ? "Current"
            : `${diff >= 0 ? "+" : ""}${formatFixed(diff, 3)} vs current`}
        </Typography>
      </Box>
    </Tooltip>
  );
}

export function DeedOptimizationCard({ opt }: { opt: DeedOptimization }) {
  const { deed, current, best, options } = opt;
  const optimizable = isOptimizable(opt);
  const regionNumber = deed.region_number ?? 0;
  const plotId = deed.plot_id ?? 0;
  const gainPct =
    current.netDEC !== 0
      ? (opt.gainDEC / Math.abs(current.netDEC)) * 100
      : null;

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          divider={<Divider orientation="vertical" flexItem />}
        >
          <Stack spacing={0.5} sx={{ minWidth: 220 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <WorksiteIcon worksite={opt.currentWorksite} size={40} />
              <Box>
                <Typography variant="subtitle1" fontWeight="bold">
                  {deed.region_number}-{deed.tract_number}-{deed.plot_number}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {opt.currentWorksite}
                </Typography>
              </Box>
            </Stack>
            <Stack
              direction="row"
              spacing={0.75}
              flexWrap="wrap"
              alignItems="center"
              useFlexGap
            >
              {deed.rarity && (
                <DeedAttributeIcon kind="Rarity" value={deed.rarity} />
              )}
              {deed.deed_type && (
                <DeedAttributeIcon kind="Terrain" value={deed.deed_type} />
              )}
              {deed.plot_status && (
                <DeedAttributeIcon kind="Status" value={deed.plot_status} />
              )}
              {deed.plot_status?.toLowerCase() === "magical" &&
                deed.magic_type && (
                  <DeedAttributeIcon kind="Element" value={deed.magic_type} />
                )}
              {opt.isConstruction && (
                <Chip size="small" color="warning" label="Under construction" />
              )}
              {current.isRetired && (
                <Chip size="small" color="warning" label="Retired worksite" />
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Base PP {formatCompactNumber(opt.basePP)} · Harvest PP{" "}
              {formatCompactNumber(opt.harvestPP)}
            </Typography>
            <Stack direction="row" spacing={0.5}>
              <LinkIcon
                href={getManageLinkPlot(regionNumber, plotId)}
                title="Open in Splinterlands"
              >
                <OpenInNewIcon fontSize="small" />
              </LinkIcon>
              <LinkIcon href={getPlannerLink(plotId)} title="Open in planner">
                {/* react-icons ignore fontSize; 20px matches MUI's small icon. */}
                <GrPlan size={20} />
              </LinkIcon>
              <LinkIcon
                href={getLandManagerProductionLink(
                  regionNumber,
                  deed.tract_number ?? 0,
                  deed.plot_number ?? 0
                )}
                title="Open in Land Manager"
              >
                <RiPlantLine size={20} />
              </LinkIcon>
            </Stack>
          </Stack>

          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
            sx={{ flex: 1 }}
          >
            {options.map((option) => (
              <OptionTile
                key={option.worksite}
                option={option}
                current={current}
                isBest={optimizable && option === best}
              />
            ))}
          </Stack>

          <Stack spacing={0.5} sx={{ minWidth: 170 }} justifyContent="center">
            {optimizable ? (
              <>
                <Typography variant="caption" color="text.secondary">
                  Switch to
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center">
                  <WorksiteIcon worksite={best.worksite} size={28} />
                  <Typography variant="body2" fontWeight="bold">
                    {best.worksite}
                  </Typography>
                </Stack>
                <Typography variant="h6" color="success.main">
                  +{formatFixed(opt.gainDEC, 3)} DEC/h
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  +{formatFixed(opt.gainDEC * 24, 2)} DEC/day
                  {gainPct !== null && ` (+${formatFixed(gainPct, 1)}%)`}
                </Typography>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Already the most profitable worksite
              </Typography>
            )}
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
