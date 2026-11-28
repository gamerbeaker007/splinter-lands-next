"use client";

import { usePlayer } from "@/lib/frontend/context/PlayerContext";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { IconButton, Tooltip } from "@mui/material";
import Link from "next/link";

export function PlayerDashboardLink({ player }: { player: string }) {
  const { setSelectedPlayer } = usePlayer();

  return (
    <Tooltip title={`View ${player}'s dashboard`}>
      <IconButton
        component={Link}
        href="/player-overview/dashboard"
        aria-label={`View ${player}'s dashboard`}
        onClick={() => setSelectedPlayer(player)}
        size="small"
        sx={{ p: 0.25 }}
      >
        <OpenInNewIcon sx={{ fontSize: 14 }} />
      </IconButton>
    </Tooltip>
  );
}
