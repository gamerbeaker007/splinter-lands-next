"use client";

import TxStatus from "@/components/land-manager/buildings/TxStatus";
import { useTxBroadcast } from "@/components/land-manager/buildings/useTxBroadcast";
import {
  ACTION_FIELDS,
  RegionSelect,
  ResourceSelect,
} from "@/components/land-manager/harvest/custom-plan/CustomPlanRowFields";
import BroadcastStatusNotice from "@/components/land-manager/shared/BroadcastStatusNotice";
import {
  renderResourceChip,
  renderResourceIcon,
} from "@/components/ui/resource/Resource";
import { Resource } from "@/constants/resource/resource";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useSplProcessingLag } from "@/hooks/useSplProcessingLag";
import { formatNumber } from "@/lib/formatters";
import { getOwnedResources } from "@/lib/frontend/land-buildings-data";
import {
  getDecBalance,
  getLandLiquidityPools,
  getLandPools,
  getPlayerPoolPositions,
  getWalletTokenBalances,
} from "@/lib/frontend/land-data";
import { pooledResources } from "@/lib/shared/landManagerUtils";
import {
  isWalletPool,
  MIN_WITHDRAW_PCT,
  WALLET_REGION_UID,
} from "@/lib/shared/poolPositionUtils";
import { RegionOption } from "@/lib/shared/regions/regionOptions";
import {
  planResourceAction,
  ResourceAction,
  ResourceActionPlan,
} from "@/lib/shared/resourceActionPlan";
import {
  AddCircleOutline,
  ArrowForward,
  RemoveCircleOutline,
  Sell,
  ShoppingCart,
  SwapHoriz,
  LocalShipping,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { Fragment, ReactNode, useState } from "react";

const ACTIONS: { value: ResourceAction; label: string; icon: ReactNode }[] = [
  { value: "buy", label: "Buy", icon: <ShoppingCart fontSize="small" /> },
  { value: "sell", label: "Sell", icon: <Sell fontSize="small" /> },
  { value: "swap", label: "Swap", icon: <SwapHoriz fontSize="small" /> },
  {
    value: "transfer",
    label: "Transfer",
    icon: <LocalShipping fontSize="small" />,
  },
  {
    value: "pool",
    label: "Deposit",
    icon: <AddCircleOutline fontSize="small" />,
  },
  {
    value: "pool_withdraw",
    label: "Withdraw",
    icon: <RemoveCircleOutline fontSize="small" />,
  },
];

/** PR-PNW-4 (Balchilven) */
const regionLabel = (r: RegionOption) => `${r.uid} (${r.name})`;

const EMPTY_FIELDS = {
  from_region_uid: "",
  to_region_uid: "",
  to_resource: "",
  amount: "",
};

const Placeholder = () => (
  <Typography variant="body2" color="text.disabled">
    —
  </Typography>
);

/** Fixed two-line preview so the dialog keeps its height whatever the action. */
function ResultPreview({
  plan,
  showRegion = true,
}: {
  plan: ResourceActionPlan | null;
  showRegion?: boolean;
}) {
  const ok = plan && "op" in plan ? plan : null;
  const chip = (symbol: string, amount: number) =>
    renderResourceChip(symbol as Resource, amount, true);

  return (
    <Stack
      gap={0.5}
      sx={{
        p: 1,
        borderRadius: 1,
        border: "1px solid",
        borderColor: plan && "error" in plan ? "warning.main" : "divider",
      }}
    >
      <Stack direction="row" alignItems="center" gap={1} minHeight={24}>
        <Typography variant="caption" color="text.secondary" width={96}>
          Expected result
        </Typography>
        {plan && "error" in plan ? (
          <Typography variant="caption" color="warning.main">
            {plan.error}
          </Typography>
        ) : ok ? (
          ok.outputs.map((o) => (
            <Fragment key={o.symbol}>{chip(o.symbol, o.amount)}</Fragment>
          ))
        ) : (
          <Placeholder />
        )}
      </Stack>
      {showRegion && (
        <Stack direction="row" alignItems="center" gap={1} minHeight={24}>
          <Typography variant="caption" color="text.secondary" width={96}>
            {ok ? `${ok.region.uid} after` : "Region after"}
          </Typography>
          {ok ? (
            <>
              {chip(ok.region.symbol, ok.region.before)}
              <ArrowForward sx={{ fontSize: 16, color: "text.secondary" }} />
              {chip(ok.region.symbol, ok.region.after)}
            </>
          ) : (
            <Placeholder />
          )}
        </Stack>
      )}
    </Stack>
  );
}

interface Props {
  username: string;
  /** The resource that was clicked. */
  symbol: string;
  /** Regions the overview currently shows. */
  regions: RegionOption[];
  open: boolean;
  refreshKey?: number;
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * One custom-plan action on a single resource, executed on its own. A wallet
 * pool (VOUCHER) only offers deposit and withdraw, without a region.
 */
export default function ResourceActionDialog({
  username,
  symbol,
  regions,
  open,
  refreshKey = 0,
  onClose,
  onSuccess,
}: Props) {
  const walletPool = isWalletPool(symbol);
  const [action, setAction] = useState<ResourceAction>(
    walletPool ? "pool" : "buy"
  );
  const [fields, setFields] = useState(EMPTY_FIELDS);

  const toResource = fields.to_resource;

  const {
    data: loaded,
    loading,
    error: loadError,
    refetch,
  } = useAsyncData(
    open
      ? `resource-action:${username}:${symbol}:${toResource}:${refreshKey}`
      : null,
    async () => {
      // `getOwnedResources` lists every region holding a resource, including
      // ones without a plot, which the production overview does not.
      const readBalances = async (): Promise<
        Record<string, Record<string, number>>
      > =>
        walletPool
          ? {
              [WALLET_REGION_UID]: await getWalletTokenBalances(username, [
                symbol,
              ]),
            }
          : (
              await getOwnedResources(
                toResource ? [symbol, toResource] : [symbol]
              )
            ).balances;
      const [balances, poolList, dec, positions] = await Promise.all([
        readBalances(),
        walletPool ? getLandLiquidityPools() : getLandPools(),
        getDecBalance(username),
        getPlayerPoolPositions(username, [symbol], false),
      ]);
      if (poolList.error) throw new Error(poolList.error);
      return { balances, pools: poolList.pools, dec, positions };
    },
    { errorMessage: "Failed to load resource data", keepPreviousData: false }
  );

  const tx = useTxBroadcast(username, onSuccess);
  const lag = useSplProcessingLag(open && !tx.busy);

  const patch = (update: Partial<typeof EMPTY_FIELDS>) =>
    setFields((prev) => ({ ...prev, ...update }));

  const selectAction = (next: ResourceAction | null) => {
    if (!next) return;
    setAction(next);
    setFields(EMPTY_FIELDS);
  };

  const isWithdraw = action === "pool_withdraw";
  const pools = loaded?.pools ?? [];

  // Only regions holding the resource can send it; any shown region can receive.
  const options = regions.map((r) => ({
    region_uid: r.uid,
    name: regionLabel(r),
  }));
  const sourceRegions = options.filter(
    (r) => (loaded?.balances[r.region_uid]?.[symbol] ?? 0) > 0
  );
  const balanceIn = (uid: string, sym: string) =>
    loaded?.balances[uid]?.[sym] ?? 0;

  const amount = Number.parseFloat(fields.amount);
  const amountOk = isWithdraw
    ? amount >= MIN_WITHDRAW_PCT && amount <= 100
    : amount > 0;
  const actionFields = ACTION_FIELDS[action].fields.filter(
    (field) => !walletPool || field.kind !== "region"
  );
  // The clicked resource is always set, so only the editable fields can block.
  const complete =
    amountOk &&
    actionFields.every((f) => f.key === "from_resource" || fields[f.key]);
  const plan: ResourceActionPlan | null =
    loaded && complete
      ? planResourceAction({
          username,
          action,
          symbol,
          fromRegion: fields.from_region_uid,
          toRegion: fields.to_region_uid,
          toResource: fields.to_resource,
          amount,
          ...loaded,
          pools,
        })
      : null;
  const canExecute =
    !!plan && "op" in plan && !tx.busy && !loading && !loadError;
  const { confirmed } = tx;

  const execute = async () => {
    if (!canExecute || !plan || !("op" in plan)) return;
    if (await tx.run([plan.op])) {
      setFields((prev) => ({ ...prev, amount: "" }));
    }
  };

  const regionsFor = (key: "from_region_uid" | "to_region_uid") =>
    key === "from_region_uid"
      ? sourceRegions
      : action === "transfer"
        ? options.filter((r) => r.region_uid !== fields.from_region_uid)
        : options;

  // What the region picker shows: the resource that leaves (from) or lands (to).
  const regionHelper = (key: "from_region_uid" | "to_region_uid") => {
    const uid = fields[key];
    if (!uid) return undefined;
    const sym =
      key === "to_region_uid" && action === "swap" ? toResource : symbol;
    return sym
      ? `Current ${sym}: ${formatNumber(balanceIn(uid, sym))}`
      : undefined;
  };

  const unset = (key?: string) =>
    !!key && key in fields && !fields[key as keyof typeof EMPTY_FIELDS];

  const amountLabel = isWithdraw
    ? "% of pool position"
    : action === "buy"
      ? "Receive"
      : "Amount";

  return (
    <Dialog
      open={open}
      onClose={tx.busy ? undefined : onClose}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle sx={{ px: 2, py: 1 }}>
        {walletPool ? "Voucher pool" : "Resource actions"}
      </DialogTitle>
      <DialogContent dividers sx={{ p: 2 }}>
        <Stack gap={2}>
          <ToggleButtonGroup
            size="small"
            exclusive
            fullWidth
            value={action}
            onChange={(_, v) => selectAction(v)}
            disabled={tx.busy}
          >
            {ACTIONS.filter(
              (a) =>
                !walletPool || a.value === "pool" || a.value === "pool_withdraw"
            ).map((a) => (
              <ToggleButton
                key={a.value}
                value={a.value}
                sx={{
                  px: 0.5,
                  flexDirection: "column",
                  gap: 0.25,
                  fontSize: "0.7rem",
                  textTransform: "none",
                }}
              >
                {a.icon}
                {a.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          <Stack
            direction="row"
            justifyContent="center"
            alignItems="center"
            gap={1}
          >
            {renderResourceIcon(symbol as Resource, 28)}
            <Typography variant="h6" fontWeight="bold">
              {symbol}
            </Typography>
          </Stack>
          {walletPool && (
            <Typography variant="caption" color="text.secondary" align="center">
              Wallet balance:{" "}
              {formatNumber(balanceIn(WALLET_REGION_UID, symbol))} {symbol}
            </Typography>
          )}

          {loading && !loaded ? (
            <Box display="flex" justifyContent="center" py={2}>
              <CircularProgress size={24} />
            </Box>
          ) : (
            <Stack gap={1.5}>
              {actionFields
                .filter(
                  (f) => f.key !== "from_resource" || f.kind !== "resource"
                )
                .map((field) =>
                  field.kind === "region" ? (
                    <RegionSelect
                      key={field.key}
                      fullWidth
                      label={field.label}
                      value={fields[field.key]}
                      regions={regionsFor(field.key)}
                      onChange={(v) => patch({ [field.key]: v })}
                      disabled={tx.busy || unset(field.requires)}
                      helperText={regionHelper(field.key)}
                    />
                  ) : (
                    <ResourceSelect
                      key={field.key}
                      fullWidth
                      label={field.label}
                      value={fields.to_resource}
                      options={pooledResources(pools)}
                      exclude={symbol}
                      onChange={(v) => patch({ to_resource: v })}
                      disabled={tx.busy || unset(field.requires)}
                    />
                  )
                )}
              <TextField
                size="small"
                fullWidth
                label={amountLabel}
                value={fields.amount}
                disabled={tx.busy}
                onChange={(e) => patch({ amount: e.target.value })}
                slotProps={{
                  input: {
                    endAdornment:
                      action !== "buy" && !isWithdraw ? (
                        <InputAdornment position="end">
                          <Button
                            size="small"
                            disabled={
                              tx.busy ||
                              loading ||
                              !!loadError ||
                              (!walletPool && !fields.from_region_uid)
                            }
                            onClick={() =>
                              patch({
                                amount: String(
                                  balanceIn(fields.from_region_uid, symbol)
                                ),
                              })
                            }
                          >
                            Max
                          </Button>
                        </InputAdornment>
                      ) : undefined,
                  },
                  htmlInput: {
                    inputMode: "decimal",
                    ...(isWithdraw && { min: MIN_WITHDRAW_PCT, max: 100 }),
                  },
                }}
                helperText={
                  isWithdraw
                    ? `Min ${MIN_WITHDRAW_PCT}%, only the part past the 30-day lock`
                    : undefined
                }
              />
            </Stack>
          )}

          {loadError && (
            <Alert
              severity="error"
              action={<Button onClick={() => void refetch()}>Retry</Button>}
            >
              {loadError}
            </Alert>
          )}
          <ResultPreview plan={plan} showRegion={!walletPool} />
          {canExecute && <BroadcastStatusNotice lag={lag} opCount={1} />}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, py: 1.5 }}>
        <TxStatus tx={tx} successText="Action confirmed." />
        <Button onClick={onClose} disabled={tx.busy}>
          {confirmed ? "Close" : "Cancel"}
        </Button>
        <Button
          variant="contained"
          disabled={!canExecute}
          startIcon={tx.busy ? <CircularProgress size={14} /> : null}
          onClick={() => void execute()}
        >
          {tx.busy ? "Executing…" : "Execute"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
