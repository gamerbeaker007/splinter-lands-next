import { addons } from "storybook/manager-api";

/**
 * Titles come from folder names (see main.ts), so the sidebar shows
 * "land-deed-card" / "dec-stake": display those as "Land Deed Card" /
 * "Dec Stake". Labels only; story ids and URLs keep the folder names.
 */
const prettify = (name: string) =>
  name.includes("-") || /^[a-z]/.test(name)
    ? name
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    : name;

addons.setConfig({
  sidebar: {
    renderLabel: (item) =>
      item.type === "group" || item.type === "component"
        ? prettify(item.name)
        : item.name,
  },
});
