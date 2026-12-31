import type { Meta, StoryObj } from "@storybook/react";
import UserMenu from "./UserMenu";

const alts = (count: number) =>
  Array.from({ length: count }, (_, i) => `alt-account-${i + 1}`);

const meta: Meta<typeof UserMenu> = {
  component: UserMenu,
  args: {
    anchorEl: typeof document === "undefined" ? null : document.body,
    username: "main-account",
    group: { main: "main-account", alts: alts(3) },
    onClose: () => console.log("close"),
    onSwitch: (account) => console.log("switch", account),
    onOpenSettings: () => console.log("settings"),
    onLogout: () => console.log("logout"),
  },
};

export default meta;
type Story = StoryObj<typeof UserMenu>;

export const WithAlts: Story = {};
export const LoggedInAsAlt: Story = { args: { username: "alt-account-2" } };
export const MoreThanTenAlts: Story = {
  args: { group: { main: "main-account", alts: alts(12) } },
};
export const NoAlts: Story = {
  args: { group: { main: "main-account", alts: [] } },
};
