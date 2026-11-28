import { Alert, Link, Typography } from "@mui/material";

type Props = {
  level: number;
  label?: string;
};

export default function BuildingLevelInfo({
  level,
  label = "Building",
}: Props) {
  return (
    <Alert severity="info" sx={{ mt: 2 }}>
      <Typography variant="body2">
        {label} level {level}: {level * 10} worker slots and a maximum base PP
        cap of {(level * 20_000).toLocaleString("en-US")} before bonuses.
      </Typography>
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
