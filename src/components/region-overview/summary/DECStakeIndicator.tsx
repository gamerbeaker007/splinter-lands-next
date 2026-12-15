import { formatCompactNumber } from "@/lib/formatters";
import { Box, Stack, Tooltip, Typography } from "@mui/material";
import React from "react";

type Props = {
  title: string;

  /**
   * Theoretical maximum DEC requirement.
   * E.g. 50K DEC per plot, for a worksite or a building.
   */
  maxPossibleStakedDec: number;

  /** DEC actually staked by the player. */
  totalDecStaked: number;

  /** DEC locked in buildings, included in the staked and required totals. */
  totalBuildingDecStaked?: number;

  /**
   * Actual DEC requirement after discounts and Runi reductions.
   */
  totalDecNeeded: number;

  /** DEC requirement removed by discount abilities. */
  totalDecSaved: number;

  /** DEC requirement removed by Runi. */
  runiStakedDEC?: number;
};

const WORKSITE_COLOR = "#7FD6AD";
const BUILDING_COLOR = "#A46FB6";
const SAVED_COLOR = "warning.main";
const RUNI_COLOR = "primary.main";
const UNUSED_COLOR = "action.hover";

const TRACK_HEIGHT = 12;

const DecStakeIndicator: React.FC<Props> = ({
  title,
  maxPossibleStakedDec,
  totalDecStaked,
  totalBuildingDecStaked = 0,
  totalDecNeeded,
  totalDecSaved,
  runiStakedDEC = 0,
}) => {
  const clamp = (value: number) => Math.min(100, Math.max(0, value));

  const toPct = (value: number) =>
    maxPossibleStakedDec > 0 ? clamp((value / maxPossibleStakedDec) * 100) : 0;

  /*
   * Requirement composition:
   *
   * required + discount + runi + unfilledCapacity = theoretical max
   *
   * Actual staking is deliberately NOT part of this equation.
   */
  const grossRequirement = totalDecNeeded + totalDecSaved + runiStakedDEC;

  const unfilledCapacity = Math.max(0, maxPossibleStakedDec - grossRequirement);

  const worksiteEnd = toPct(totalDecNeeded - totalBuildingDecStaked);
  const requiredEnd = toPct(totalDecNeeded);
  const savedEnd = toPct(totalDecNeeded + totalDecSaved);
  const runiEnd = toPct(grossRequirement);

  /*
   * Actual stake is a separate measurement.
   */
  const worksiteStake = totalDecStaked - totalBuildingDecStaked;
  const buildingStakedEnd = toPct(totalBuildingDecStaked);
  const stakedEnd = toPct(totalDecStaked);

  const delta = totalDecStaked - totalDecNeeded;

  const stakedOverMax = Math.max(0, totalDecStaked - maxPossibleStakedDec);

  const compositionOverMax = Math.max(
    0,
    grossRequirement - maxPossibleStakedDec
  );

  return (
    <Box
      sx={{
        width: "100%",
        p: 2,
        border: "1px solid",
        borderColor: "secondary.main",
        borderRadius: 3,
      }}
    >
      {/* Header */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="baseline"
        spacing={2}
        mb={2}
      >
        <Box>
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            {title}
          </Typography>

          <Typography variant="h5" fontWeight={700}>
            {formatCompactNumber(totalDecStaked, { maximumFractionDigits: 2 })}

            <Typography
              component="span"
              variant="body2"
              color="text.secondary"
              ml={0.5}
            >
              DEC staked
            </Typography>
          </Typography>
        </Box>

        <Tooltip
          title={
            delta >= 0
              ? `${formatCompactNumber(delta)} DEC staked above the requirement`
              : `${formatCompactNumber(
                  Math.abs(delta)
                )} DEC short of the requirement`
          }
        >
          <Typography
            variant="body2"
            fontWeight={600}
            color={delta >= 0 ? "success.main" : "error.main"}
            sx={{ whiteSpace: "nowrap" }}
          >
            {delta >= 0 ? "▲" : "▼"}{" "}
            {formatCompactNumber(Math.abs(delta), { maximumFractionDigits: 2 })}{" "}
            DEC
          </Typography>
        </Tooltip>
      </Stack>

      {/* ============================================================
          REQUIREMENT COMPOSITION
          ============================================================ */}

      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        mb={0.5}
      >
        <Typography variant="caption" color="text.secondary" fontWeight={600}>
          Requirement
        </Typography>

        <Typography variant="caption" color="text.secondary">
          {formatCompactNumber(totalDecNeeded, { maximumFractionDigits: 2 })}{" "}
          DEC needed
        </Typography>
      </Stack>

      <Box
        sx={{
          position: "relative",
          height: TRACK_HEIGHT,
          borderRadius: 999,
          bgcolor: UNUSED_COLOR,
          overflow: "hidden",
        }}
      >
        {/* Required */}
        {worksiteEnd > 0 && (
          <Tooltip
            title={`${formatCompactNumber(totalDecNeeded - totalBuildingDecStaked)} DEC required for worksites`}
          >
            <Box
              sx={{
                position: "absolute",
                inset: 0,
                width: `${worksiteEnd}%`,
                bgcolor: WORKSITE_COLOR,
              }}
            />
          </Tooltip>
        )}

        {requiredEnd > worksiteEnd && (
          <Tooltip
            title={`${formatCompactNumber(totalBuildingDecStaked)} DEC locked in buildings`}
          >
            <Box
              sx={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${worksiteEnd}%`,
                width: `${requiredEnd - worksiteEnd}%`,
                bgcolor: BUILDING_COLOR,
              }}
            />
          </Tooltip>
        )}

        {/* Discount */}
        {savedEnd > requiredEnd && (
          <Tooltip
            title={`${formatCompactNumber(
              totalDecSaved
            )} DEC saved by discount abilities`}
          >
            <Box
              sx={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${requiredEnd}%`,
                width: `${savedEnd - requiredEnd}%`,
                bgcolor: SAVED_COLOR,
              }}
            />
          </Tooltip>
        )}

        {/* Runi */}
        {runiEnd > savedEnd && (
          <Tooltip
            title={`${formatCompactNumber(
              runiStakedDEC
            )} DEC requirement removed by Runi`}
          >
            <Box
              sx={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${savedEnd}%`,
                width: `${runiEnd - savedEnd}%`,
                bgcolor: RUNI_COLOR,
              }}
            />
          </Tooltip>
        )}

        {/*
          Everything remaining is unused plot capacity.
          No explicit Box is needed because the track background
          already represents UNUSED_COLOR.
        */}
      </Box>

      {/* Requirement legend */}
      <Stack
        direction="row"
        flexWrap="wrap"
        columnGap={1.5}
        rowGap={0.5}
        mt={0.75}
      >
        <LegendItem
          color={WORKSITE_COLOR}
          label={`Worksites ${formatCompactNumber(totalDecNeeded - totalBuildingDecStaked, { maximumFractionDigits: 2 })}`}
        />

        {totalBuildingDecStaked > 0 && (
          <LegendItem
            color={BUILDING_COLOR}
            label={`Buildings ${formatCompactNumber(totalBuildingDecStaked, { maximumFractionDigits: 2 })}`}
          />
        )}
        {totalDecSaved > 0 && (
          <LegendItem
            color={SAVED_COLOR}
            label={`Discount ${formatCompactNumber(totalDecSaved, { maximumFractionDigits: 2 })}`}
          />
        )}

        {runiStakedDEC > 0 && (
          <LegendItem
            color={RUNI_COLOR}
            label={`Runi ${formatCompactNumber(runiStakedDEC, { maximumFractionDigits: 2 })}`}
          />
        )}

        {unfilledCapacity > 0 && (
          <LegendItem
            color={UNUSED_COLOR}
            label={`Unfilled Capacity ${formatCompactNumber(unfilledCapacity, { maximumFractionDigits: 2 })}`}
          />
        )}
      </Stack>

      {/* ============================================================
          ACTUAL STAKE
          ============================================================ */}

      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        mt={2}
        mb={0.5}
      >
        <Typography variant="caption" color="text.secondary" fontWeight={600}>
          Actual stake
        </Typography>

        <Typography variant="caption" color="text.secondary">
          {formatCompactNumber(totalDecStaked, { maximumFractionDigits: 2 })}{" "}
          DEC
        </Typography>
      </Stack>

      <Box
        role="progressbar"
        aria-label={`${title} DEC staked`}
        aria-valuemin={0}
        aria-valuemax={maxPossibleStakedDec}
        aria-valuenow={Math.min(totalDecStaked, maxPossibleStakedDec)}
        aria-valuetext={`${formatCompactNumber(totalDecStaked)} DEC staked: ${formatCompactNumber(worksiteStake)} in worksites and ${formatCompactNumber(totalBuildingDecStaked)} in buildings; ${formatCompactNumber(totalDecNeeded)} DEC required`}
        sx={{
          position: "relative",
          height: TRACK_HEIGHT,
          borderRadius: 999,
          bgcolor: "action.hover",
          overflow: "visible",
        }}
      >
        {buildingStakedEnd > 0 && (
          <Tooltip
            title={`${formatCompactNumber(totalBuildingDecStaked)} DEC staked in buildings`}
          >
            <Box
              sx={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                width: `${buildingStakedEnd}%`,
                bgcolor: BUILDING_COLOR,
                borderRadius:
                  stakedEnd > buildingStakedEnd ? "999px 0 0 999px" : 999,
              }}
            />
          </Tooltip>
        )}
        {stakedEnd > buildingStakedEnd && (
          <Tooltip
            title={`${formatCompactNumber(worksiteStake)} DEC staked in worksites`}
          >
            <Box
              sx={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${buildingStakedEnd}%`,
                width: `${stakedEnd - buildingStakedEnd}%`,
                bgcolor: WORKSITE_COLOR,
                borderRadius: buildingStakedEnd > 0 ? "0 999px 999px 0" : 999,
              }}
            />
          </Tooltip>
        )}

        {/* Required target */}
        <Tooltip title={`${formatCompactNumber(totalDecNeeded)} DEC required`}>
          <Box
            sx={{
              position: "absolute",
              left: `${requiredEnd}%`,
              top: -4,
              bottom: -4,
              width: 2,
              bgcolor: "text.primary",
              transform: "translateX(-1px)",
              zIndex: 1,
            }}
          />
        </Tooltip>
      </Box>

      {/* Scale */}
      <Stack direction="row" justifyContent="space-between" mt={0.5}>
        <Typography variant="caption" color="text.secondary">
          0
        </Typography>

        <Typography variant="caption" color="text.secondary">
          Max{" "}
          {formatCompactNumber(maxPossibleStakedDec, {
            maximumFractionDigits: 2,
          })}
        </Typography>
      </Stack>

      <Stack
        direction="row"
        flexWrap="wrap"
        columnGap={1.5}
        rowGap={0.5}
        mt={0.5}
      >
        <LegendItem
          color={BUILDING_COLOR}
          label={`Building stake ${formatCompactNumber(totalBuildingDecStaked, { maximumFractionDigits: 2 })}`}
        />
        <LegendItem
          color={WORKSITE_COLOR}
          label={`Worksite stake ${formatCompactNumber(worksiteStake, { maximumFractionDigits: 2 })}`}
        />
      </Stack>

      {/* Stake status */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        mt={0.75}
      >
        <Typography variant="caption" color="text.secondary">
          Target{" "}
          {formatCompactNumber(totalDecNeeded, { maximumFractionDigits: 2 })}
        </Typography>

        <Typography
          variant="caption"
          fontWeight={600}
          color={delta >= 0 ? "success.main" : "error.main"}
        >
          {delta >= 0
            ? `${formatCompactNumber(delta, { maximumFractionDigits: 2 })} above target`
            : `${formatCompactNumber(Math.abs(delta), { maximumFractionDigits: 2 })} short`}
        </Typography>
      </Stack>

      {/* Exceptional states */}
      {stakedOverMax > 0 && (
        <Typography
          variant="caption"
          color="warning.main"
          display="block"
          mt={0.5}
        >
          +{formatCompactNumber(stakedOverMax, { maximumFractionDigits: 2 })}{" "}
          DEC staked above theoretical max
        </Typography>
      )}

      {compositionOverMax > 0 && (
        <Typography
          variant="caption"
          color="error.main"
          display="block"
          mt={0.5}
        >
          Requirement composition exceeds theoretical maximum by{" "}
          {formatCompactNumber(compositionOverMax, {
            maximumFractionDigits: 2,
          })}{" "}
          DEC
        </Typography>
      )}
    </Box>
  );
};

const LegendItem = ({ color, label }: { color: string; label: string }) => (
  <Stack direction="row" alignItems="center" spacing={0.5}>
    <Box
      sx={{
        width: 8,
        height: 8,
        flexShrink: 0,
        borderRadius: "50%",
        bgcolor: color,
        border: "1px solid",
        borderColor: "divider",
      }}
      aria-hidden
    />

    <Typography variant="caption" color="text.secondary">
      {label}
    </Typography>
  </Stack>
);

export default DecStakeIndicator;
