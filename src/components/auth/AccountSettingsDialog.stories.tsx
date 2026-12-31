import type { Meta, StoryObj } from "@storybook/react";
import AccountSettingsDialog from "./AccountSettingsDialog";

const meta: Meta<typeof AccountSettingsDialog> = {
  component: AccountSettingsDialog,
  args: {
    open: true,
    username: "main-account",
    group: { main: "main-account", alts: ["alt-one", "alt-two", "alt-three"] },
    onClose: () => console.log("close"),
    onSwitch: (account) => console.log("switch", account),
    onAddAlt: async (account) => console.log("add", account),
    checkMaintenance: async () => false,
    onRemoveAlt: async (account) => console.log("remove", account),
  },
};

export default meta;
type Story = StoryObj<typeof AccountSettingsDialog>;

export const MainAccount: Story = {};
export const LoggedInAsAlt: Story = { args: { username: "alt-two" } };
export const NoAlts: Story = {
  args: { group: { main: "main-account", alts: [] } },
};
