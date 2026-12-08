"use client";

import { resourceName } from "@/components/resource/ResourceLabel";
import { formatNumber } from "@/lib/formatters";
import { buildClaimWorkOrdersOp } from "@/lib/shared/operations/opBuilders";
import {
  findRegionOption,
  regionOptionLabel,
  type RegionOption,
} from "@/lib/shared/regions/regionOptions";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { TAX_RATE } from "@/lib/shared/statics";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import type { ClaimLine } from "./buildingRows";
import TxStatus from "./TxStatus";
import { useTxBroadcast } from "./useTxBroadcast";

interface Props {
  player: string;
  /** What the claim pays out (`claimLines`). */
  lines: ClaimLine[];
  regions: RegionOption[];
  onClose: () => void;
  onDone: () => void;
}

const plural = (n: number) => `${n} work order${n === 1 ? "" : "s"}`;

/** Lines grouped by where they land; the balance (PB items) last. */
function byDestination(lines: ClaimLine[]): [string | null, ClaimLine[]][] {
  const groups = new Map<string | null, ClaimLine[]>();
  for (const line of lines) {
    groups.set(line.regionUid, [...(groups.get(line.regionUid) ?? []), line]);
  }
  return [...groups].sort(([a], [b]) =>
    a === null ? 1 : b === null ? -1 : a.localeCompare(b)
  );
}

function ClaimLineRow({ line, player }: { line: ClaimLine; player: string }) {
  const building = `${line.building ?? "Building"} · plot ${line.plotId}`;
  const source =
    line.kind === "rent"
      ? `rent from ${line.counterparty}'s order on your ${building}`
      : line.counterparty === player
        ? building
        : `${building} of ${line.counterparty}`;
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <Box
        component="img"
        src={resourceIconUrl(line.symbol)}
        alt=""
        aria-hidden="true"
        sx={{ width: 22, height: 22, objectFit: "contain" }}
      />
      <Box minWidth={0}>
        <Typography variant="body2">
          {formatNumber(line.quantity)} {resourceName(line.symbol)}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {source}
        </Typography>
      </Box>
    </Stack>
  );
}

/**
 * `sm_claim_work_orders` in one broadcast: the player's own finished orders
 * (default mode) and, when renters' orders on the player's buildings are
 * done, those too (`bldg_mode: 1`), which frees their queue spots. Lists what
 * each pays out and where it lands.
 */
export default function ClaimWorkOrdersDialog({
  player,
  lines,
  regions,
  onClose,
  onDone,
}: Props) {
  const tx = useTxBroadcast(player, onDone);
  const ownCount = lines.filter((line) => line.kind === "own").length;
  const rentCount = lines.length - ownCount;

  const claim = () =>
    tx.run([
      ...(ownCount > 0 ? [buildClaimWorkOrdersOp(player)] : []),
      ...(rentCount > 0
        ? [buildClaimWorkOrdersOp(player, { buildingMode: true })]
        : []),
    ]);

  const destinationLabel = (uid: string | null) => {
    if (uid === null) return "Your balance";
    const region = findRegionOption(regions, uid);
    return region ? `Region ${regionOptionLabel(region)}` : uid;
  };

  return (
    <Dialog
      open
      onClose={tx.busy ? undefined : onClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle>Claim finished work orders</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} mt={1}>
          {ownCount > 0 && (
            <Typography variant="body2">
              Claim {plural(ownCount)} you placed.
            </Typography>
          )}
          {rentCount > 0 && (
            <Typography variant="body2">
              Settle {plural(rentCount)} other players placed on your buildings;
              this frees their queue spots and pays you the rent. Their share
              goes to them.
            </Typography>
          )}
          {byDestination(lines).map(([uid, group]) => (
            <Box key={uid ?? "balance"}>
              <Divider textAlign="left" sx={{ mb: 1 }}>
                <Typography variant="caption" fontWeight={600}>
                  {destinationLabel(uid)}
                </Typography>
              </Divider>
              <Stack spacing={1}>
                {group.map((line) => (
                  <ClaimLineRow
                    key={`${line.kind}-${line.orderId}`}
                    line={line}
                    player={player}
                  />
                ))}
              </Stack>
            </Box>
          ))}
          <Typography variant="caption" color="text.secondary">
            Amounts are after the {TAX_RATE * 100}% kingdom tax, transport fee
            and rent. Resources land in the order&apos;s destination region,
            items in your balance. Work orders can&apos;t be claimed one by one:
            this claims every finished order.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <TxStatus tx={tx} successText="Work orders claimed." />
        <Button onClick={onClose} disabled={tx.busy}>
          {tx.confirmed ? "Close" : "Cancel"}
        </Button>
        {!tx.confirmed && (
          <Button
            variant="contained"
            onClick={claim}
            disabled={tx.busy || lines.length === 0}
          >
            {tx.busy ? "Claiming…" : "Claim"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
