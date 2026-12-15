import { PlayerProductionSummaryEnriched } from "@/types/PlayerProductionSummaryEnriched";
import { Alert, Box } from "@mui/material";
import RatioRankPlot from "./RatioRankPlot";
import DECEarningCharts from "@/components/player-efficiency/DECEarningCharts";

type Props = {
  currentPlayer?: string;
  playerSummaryData?: PlayerProductionSummaryEnriched[] | null;
};

export default function DECPage({ currentPlayer, playerSummaryData }: Props) {
  if (!playerSummaryData) {
    return <Box>... Loading Data</Box>;
  }
  const unavailable = playerSummaryData.filter((row) => row.total_dec === null);
  const current = unavailable.find((row) => row.player === currentPlayer);
  const net = current?.net_resources;
  const currentUnpriced = current?.unpriced_resources.map((resource) => {
    const amount =
      net && typeof net === "object" && !Array.isArray(net)
        ? net[resource]
        : null;
    return typeof amount === "number"
      ? `${resource} (${amount.toFixed(2)}/hr net)`
      : resource;
  });

  return (
    <Box display="flex" flexDirection="column" gap={2} mb={2}>
      {unavailable.length > 0 && (
        <Alert severity="warning">
          DEC totals and rankings are unavailable for {unavailable.length}{" "}
          player(s) because some resources cannot be priced.
          {currentUnpriced &&
            ` Your unpriced resources: ${currentUnpriced.join(", ")}.`}
        </Alert>
      )}
      <DECEarningCharts
        data={playerSummaryData}
        currentPlayer={currentPlayer}
      />

      <RatioRankPlot
        data={playerSummaryData}
        currentPlayer={currentPlayer}
        xColumn="count"
        yColumn="total_dec"
        hoverLabel="Count"
        title="Total DEC earned vs amount of plots (PP as bubble size)"
        xAxisTitle="Amount of Plots"
        yAxisTitle="DEC /hr"
      />
    </Box>
  );
}
