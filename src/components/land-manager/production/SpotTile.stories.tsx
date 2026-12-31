import { Stack } from "@mui/material";
import type { Meta, StoryObj } from "@storybook/react";
import { FilledItemSpot } from "./SpotTile";

const TITLES = [
  "The Gambler",
  "Legionnaire",
  "Praetorian",
  "Renowned",
  "Veteran",
  "Proven",
  "Myth Hunter",
  "Fable Scout",
  "Saga Seeker",
  "Emissary",
];

const meta: Meta<typeof FilledItemSpot> = { component: FilledItemSpot };
export default meta;

/** The title icons are SVGs of very different sizes; all must fit the frame. */
export const Titles: StoryObj<typeof FilledItemSpot> = {
  render: () => (
    <Stack direction="row" flexWrap="wrap" gap={2}>
      {TITLES.map((name) => (
        <FilledItemSpot
          key={name}
          label="Title"
          item={{
            uid: name,
            name,
            stakeTypeUid: "STK-LND-TTL",
            boost: 0.1,
            fromChain: true,
          }}
          onClear={() => {}}
        />
      ))}
    </Stack>
  ),
};
