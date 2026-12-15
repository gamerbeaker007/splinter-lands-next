import { dec_icon_url, sps_icon_url } from "@/lib/shared/statics_icon_urls";
import InfoIcon from "@mui/icons-material/Info";
import { Sell, ShoppingCart } from "@mui/icons-material";
import { Box, Skeleton, Stack, Tooltip, Typography } from "@mui/material";
import Image from "next/image";
import type { ReactNode } from "react";
import type { ConversionTotal } from "./userResourceConversion";

type Props = {
  buy: ConversionTotal;
  sell: ConversionTotal;
  decExtra: number;
  loading?: boolean;
};

const IMAGE_SIZE = 32;

function Amount({
  icon,
  symbol,
  value,
  digits,
  loading,
  info,
}: {
  icon: string;
  symbol: string;
  value: number | null;
  digits: number;
  loading: boolean;
  info?: ReactNode;
}) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" minWidth={150}>
      <Image src={icon} alt={symbol} width={IMAGE_SIZE} height={IMAGE_SIZE} />
      {loading ? (
        <Skeleton variant="rectangular" width={80} height={24} />
      ) : (
        <Typography fontWeight="bold">
          {value === null ? "N/A" : value.toFixed(digits)} {symbol}
        </Typography>
      )}
      {info}
    </Stack>
  );
}

function Side({
  icon,
  title,
  caption,
  total,
  loading,
  info,
}: {
  icon: ReactNode;
  title: string;
  caption: string;
  total: ConversionTotal;
  loading: boolean;
  info?: ReactNode;
}) {
  return (
    <Box
      p={1.5}
      border="1px solid"
      borderColor="divider"
      borderRadius={2}
      minWidth={260}
      flex={1}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        {icon}
        <Typography fontWeight="bold">{title}</Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary">
        {caption}
      </Typography>
      <Stack direction="row" flexWrap="wrap" gap={2} mt={1}>
        <Amount
          icon={dec_icon_url}
          symbol="DEC"
          value={total.dec}
          digits={3}
          loading={loading}
          info={info}
        />
        <Amount
          icon={sps_icon_url}
          symbol="SPS"
          value={total.sps}
          digits={2}
          loading={loading}
        />
      </Stack>
    </Box>
  );
}

/** What the selection costs to buy and what it brings when sold. */
export function ResourceOutput({
  buy,
  sell,
  decExtra,
  loading = false,
}: Props) {
  return (
    <Stack direction="row" flexWrap="wrap" gap={2}>
      <Side
        icon={<ShoppingCart color="error" />}
        title="Buy (you pay)"
        caption="DEC to buy these amounts on the trade hub"
        total={buy}
        loading={loading}
        info={
          decExtra > 0 && (
            <Tooltip
              title={`Includes the fixed cost of ${decExtra.toFixed(2)} DEC`}
              arrow
            >
              <InfoIcon sx={{ fontSize: 16 }} />
            </Tooltip>
          )
        }
      />
      <Side
        icon={<Sell color="success" />}
        title="Sell (you receive)"
        caption="DEC you get for selling these amounts on the trade hub"
        total={sell}
        loading={loading}
      />
    </Stack>
  );
}
