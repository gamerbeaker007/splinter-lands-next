"use client";

import PlayerWorkOrderHistoryPage from "@/components/player-overview/work-orders/PlayerWorkOrderHistoryPage";
import { Box, CircularProgress } from "@mui/material";
import { Suspense } from "react";

export default function WorkOrdersRoute() {
  return (
    <Suspense
      fallback={
        <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
          <CircularProgress />
        </Box>
      }
    >
      <PlayerWorkOrderHistoryPage />
    </Suspense>
  );
}
