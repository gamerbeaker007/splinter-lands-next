import type { BuildingLevel } from "@/lib/shared/buildings/building-catalog";
import { Alert, Link, Typography } from "@mui/material";

type Props = {
  level: BuildingLevel;
  label?: string;
};

export default function BuildingLevelInfo({
  level,
  label = "Building",
}: Props) {
  return (
    <Alert severity="info" sx={{ mt: 2 }}>
      <Typography variant="body2">
        {label} level {level.level}: {level.workerSlots} worker slots, a maximum
        base PP cap of {level.basePpCap.toLocaleString("en-US")} before bonuses
        and room for {level.maxQueueSize} queued work orders.
      </Typography>
      {level.ppBoost !== 0 && (
        <Typography variant="body2">
          SPL lists a work-order PP boost of {level.ppBoost} for this level; it
          is not included in the estimates here.
        </Typography>
      )}
      <Typography variant="body2">
        A foreman is required and occupies a worker slot; the foreman&apos;s
        limit can reduce the effective base PP cap.{" "}
        <Link
          href="https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/structures-and-resources/buildings/foremen"
          target="_blank"
          rel="noreferrer"
        >
          Foreman limits
        </Link>
      </Typography>
    </Alert>
  );
}
