import type { StorybookConfig } from "@storybook/nextjs";
import { readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The Storybook tree follows the folders; stories set no `title`.
 *
 *  UI/     src/components/ui    generic, knows nothing about Splinterlands
 *  Land/   src/components/land  Splinterlands pieces used on more than one page
 *          (+ src/components/filter, the shared filter drawer)
 *  Pages/  src/components/<page>  used by one page; every other folder
 *  Dev/    src/dev               test harnesses, regression and size checks
 *
 * A component moves up a tier (Pages → Land / UI) once a second page uses it.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, "../src");
const COMPONENTS = join(SRC, "components");

const FIXED: Record<string, string> = {
  ui: "UI",
  land: "Land",
  filter: "Land/Filter",
};

/** "land-manager" / "cardFilter" → "Land Manager" / "Card Filter". */
const pageName = (dir: string) =>
  dir
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[-_\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const sections = [
  ...readdirSync(COMPONENTS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({
      directory: join(COMPONENTS, entry.name),
      titlePrefix: FIXED[entry.name] ?? `Pages/${pageName(entry.name)}`,
    })),
  { directory: join(SRC, "dev"), titlePrefix: "Dev" },
];

// A story outside these folders would silently disappear: fail instead.
const stray = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.stories\.(tsx?|jsx?|mdx)$/.test(file))
  .map((file) => join(SRC, file))
  .filter(
    (file) =>
      !sections.some((s) => !relative(s.directory, file).startsWith(".."))
  );
if (stray.length > 0) {
  throw new Error(
    `Stories outside src/components/* and src/dev are not shown:\n${stray.join("\n")}`
  );
}

const config: StorybookConfig = {
  stories: sections.map(({ directory, titlePrefix }) => ({
    directory: relative(HERE, directory),
    titlePrefix,
    files: "**/*.@(mdx|stories.@(js|jsx|mjs|ts|tsx))",
  })),
  addons: [
    "@chromatic-com/storybook",
    "@storybook/addon-docs",
    "@storybook/addon-a11y",
    "@storybook/addon-vitest",
  ],
  framework: "@storybook/nextjs",
  staticDirs: ["../public"],
};
export default config;
