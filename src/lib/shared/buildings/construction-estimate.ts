import { hoursBetweenMs } from "@/lib/shared/buildings/work-order-estimate";

export interface ConstructionSpeedUpEstimate {
  hoursLeft: number | null;
  hoursAfterCrystals: number | null;
}

export function estimateConstructionSpeedUp(input: {
  remainingPp: number | null;
  ppPerHour: number;
  projectedEndMs: number | null;
  nowMs: number;
  timeCrystals: number;
  timeCrystalPp: number;
}): ConstructionSpeedUpEstimate {
  const { remainingPp, ppPerHour, projectedEndMs, nowMs } = input;
  if (remainingPp === null) {
    return { hoursLeft: null, hoursAfterCrystals: null };
  }

  const hoursLeft =
    projectedEndMs !== null
      ? hoursBetweenMs(nowMs, projectedEndMs)
      : ppPerHour > 0
        ? remainingPp / ppPerHour
        : null;
  const hoursAfterCrystals =
    hoursLeft === null || ppPerHour <= 0 || input.timeCrystalPp <= 0
      ? null
      : Math.max(
          0,
          hoursLeft -
            Math.min(remainingPp, input.timeCrystals * input.timeCrystalPp) /
              ppPerHour
        );

  return { hoursLeft, hoursAfterCrystals };
}
