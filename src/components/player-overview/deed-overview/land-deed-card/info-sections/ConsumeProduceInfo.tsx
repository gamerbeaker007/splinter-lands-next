import OreEstimateWarning from "@/components/planning/output/OreEstimateWarning";
import { TAX_ROWS_SHOWN } from "@/components/planning/output/ResourceOutput";
import { Resource } from "@/constants/resource/resource";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { CSSSize } from "@/types/cssSize";
import { ResourceWithDEC } from "@/types/productionInfo";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Tooltip,
  Typography,
} from "@mui/material";
import Image from "next/image";
import { useState } from "react";

type Props = {
  resource: Resource;
  produce?: ResourceWithDEC[];
  consume?: ResourceWithDEC[];
  isOreMine?: boolean;
  pos?: { x?: CSSSize; y?: CSSSize; w?: CSSSize };
};

function ResourceRow({
  row,
  suffix,
  showName = false,
}: {
  row: ResourceWithDEC;
  suffix: string;
  showName?: boolean;
}) {
  return (
    <Box display="flex" alignItems="center" gap={0.5}>
      <Image
        src={resourceIconUrl(row.resource)}
        alt={row.resource}
        width={25}
        height={25}
      />
      <Typography fontSize="1.1rem" color="white">
        {showName ? `${row.resource}: ` : ""}
        {row.amount.toFixed(1)} {suffix}
      </Typography>
    </Box>
  );
}

export const ConsumeProduceInfo: React.FC<Props> = ({
  produce = [],
  consume = [],
  pos = { x: "0px", y: "0px", w: "auto" },
  resource,
  isOreMine = false,
}) => {
  const [open, setOpen] = useState(false);
  const { x, y, w } = pos;
  const isTax = resource === "TAX";
  const suffix = isTax ? "" : "/h";
  const rows = isTax
    ? [...produce].sort((a, b) =>
        a.resource === ("TRIFOIL" as Resource)
          ? -1
          : b.resource === ("TRIFOIL" as Resource)
            ? 1
            : b.sellPriceDEC - a.sellPriceDEC
      )
    : produce;
  const oreTotal = isOreMine
    ? {
        resource: "ORE" as Resource,
        amount: rows.reduce((sum, row) => sum + row.amount, 0),
        buyPriceDEC: 0,
        sellPriceDEC: 0,
      }
    : null;
  const shown = isTax ? rows.slice(0, TAX_ROWS_SHOWN) : rows;
  const grainConsumed =
    consume.find((r) => r.resource === "GRAIN")?.amount ?? 0;

  return (
    <Box
      sx={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        textAlign: "left",
      }}
    >
      <Tooltip
        arrow
        title={
          <Box>
            <Typography fontWeight="bold">Consumes:</Typography>
            {consume.map((row) => (
              <ResourceRow key={row.resource} row={row} suffix={suffix} />
            ))}
          </Box>
        }
      >
        <Typography fontSize="1.1rem" fontWeight="bold" mb={0.5} color="white">
          {isTax ? "Ready to collect:" : "Production:"}
        </Typography>
      </Tooltip>
      {oreTotal ? (
        <Box display="flex" alignItems="center">
          <ResourceRow row={oreTotal} suffix={suffix} />
          <OreEstimateWarning rows={rows} />
        </Box>
      ) : (
        shown.map((row) => (
          <Box key={row.resource}>
            <ResourceRow row={row} suffix={suffix} />
            {!isTax && row.resource === "GRAIN" && (
              <Typography fontSize="1.1rem" color="white">
                net: {(row.amount - grainConsumed).toFixed(1)} {suffix}
              </Typography>
            )}
          </Box>
        ))
      )}
      {isTax && rows.length > shown.length && (
        <Button size="small" onClick={() => setOpen(true)}>
          Show more (+{rows.length - shown.length})
        </Button>
      )}
      {!isTax && (
        <Typography variant="caption" color="gray" fontSize="1.1rem">
          (incl. tax)
        </Typography>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Ready to collect</DialogTitle>
        <DialogContent dividers>
          {rows.map((row) => (
            <ResourceRow key={row.resource} row={row} suffix="" showName />
          ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
