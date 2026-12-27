import { playerWorkOrderHistoryHref } from "@/lib/shared/buildings/player-work-order-history";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Link from "next/link";

export type Props = {
  player: string;
  plotId: number;
};

export const WorkOrdersLink: React.FC<Props> = ({ player, plotId }) => (
  <Tooltip title="Work Order History">
    <IconButton
      size="small"
      component={Link}
      href={playerWorkOrderHistoryHref(player, plotId)}
      sx={{
        bgcolor: "rgba(255,255,255,0.85)",
        "&:hover": { bgcolor: "rgba(255,255,255,1)" },
      }}
    >
      <ReceiptLongIcon fontSize="small" htmlColor="#666" />
    </IconButton>
  </Tooltip>
);
