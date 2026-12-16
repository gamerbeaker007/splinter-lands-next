import { formatFixed, formatInt } from "@/lib/formatters";
import type { RegionSummary } from "@/types/regionSummary";
import { Box, Card, CardContent, Typography } from "@mui/material";

type Props = {
  summary: Pick<
    RegionSummary,
    "deedsCount" | "deedsInUse" | "deedsWithHarvestPP"
  >;
};

export function DeedActivitySummary({ summary }: Props) {
  const { deedsCount, deedsInUse, deedsWithHarvestPP } = summary;
  const activity = [
    { label: "Active (in use)", count: deedsInUse },
    { label: "Active (harvest PP > 0)", count: deedsWithHarvestPP },
  ];

  return (
    <Box display="flex" flexWrap="wrap" gap={2}>
      <Card variant="outlined" sx={{ minWidth: 180 }}>
        <CardContent>
          <Typography variant="body2">Owned deeds</Typography>
          <Typography variant="h5">{formatInt(deedsCount)}</Typography>
        </CardContent>
      </Card>
      {activity.map(({ label, count }) => (
        <Card key={label} variant="outlined" sx={{ minWidth: 180 }}>
          <CardContent>
            <Typography variant="body2">{label}</Typography>
            <Typography variant="h5">
              {deedsCount === 0
                ? "N/A"
                : `${formatFixed((count / deedsCount) * 100)}%`}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {formatInt(count)} of {formatInt(deedsCount)} deeds
            </Typography>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
