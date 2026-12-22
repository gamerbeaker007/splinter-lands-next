import {
  findCatalogBuilding,
  mapBuildingCatalog,
} from "@/lib/shared/buildings/building-catalog";
import { buildingDefinitions } from "@/lib/shared/buildings/building-data";
import {
  planBuildingUpgrade,
  type ProducerAssignment,
  type UpgradeProducer,
} from "@/lib/shared/buildings/upgrade-plan";
import buildingsStatic from "@/lib/shared/fixtures/buildingsStatic.json";
import fixture from "@/lib/shared/fixtures/upgradeCalculatorPlayer.json";
import type { SplBuildingsStaticResponse } from "@/types/spl/buildingsStatic";
import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { expect, screen, userEvent, within } from "storybook/test";
import UpgradePlanView from "./UpgradePlanView";

/**
 * A player's Arcane Dispensary 2 → 3 on real land data (read
 * 2026-12-22, `upgradeCalculatorPlayer.json`). They own three Blast Furnaces
 * that make Limestone, four Mills that make Elana Bread, two Sawmills and two
 * Foundries.
 */
const catalog = mapBuildingCatalog(
  (buildingsStatic as SplBuildingsStaticResponse).data
);
const producers = fixture.producers as UpgradeProducer[];
const dispensary = producers.find((p) => p.key === String(fixture.plotId))!;
const targetLevel = dispensary.level + 1;

function DispensaryUpgrade({ initial }: { initial: ProducerAssignment }) {
  const [assignment, setAssignment] = useState(initial);
  const [ppOverrides, setPpOverrides] = useState<Record<string, number>>({});
  const [rateOverrides, setRateOverrides] = useState<Record<string, number>>(
    {}
  );
  const setOverride =
    (set: typeof setPpOverrides) => (key: string, value: number | null) =>
      set((prev) => {
        const next = { ...prev };
        if (value === null) delete next[key];
        else next[key] = value;
        return next;
      });
  const plan = planBuildingUpgrade({
    catalog,
    building: dispensary.building,
    affinity: dispensary.affinity,
    currentLevel: dispensary.level,
    targetLevel,
    constructionPpPerHour: dispensary.ppPerHour,
    inventory: fixture.inventory,
    producers,
    assignment,
    ratesPerHour: fixture.ratesPerHour,
    ppOverrides,
    rateOverrides,
  });
  return (
    <UpgradePlanView
      plan={plan}
      buildingName={findCatalogBuilding(catalog, dispensary.building).name}
      buildingImage={
        buildingDefinitions.find((d) => d.id === dispensary.building)!.image
      }
      currentLevel={dispensary.level}
      targetLevel={targetLevel}
      haveRates
      assignment={assignment}
      onAssignment={setAssignment}
      onPpOverride={setOverride(setPpOverrides)}
      onRateOverride={setOverride(setRateOverrides)}
      overrideCount={
        Object.keys(ppOverrides).length + Object.keys(rateOverrides).length
      }
      onResetOverrides={() => {
        setPpOverrides({});
        setRateOverrides({});
      }}
    />
  );
}

const meta: Meta<typeof DispensaryUpgrade> = { component: DispensaryUpgrade };
export default meta;
type Story = StoryObj<typeof DispensaryUpgrade>;

const furnaces = (canvasElement: HTMLElement) =>
  within(canvasElement).queryAllByLabelText(/^PP per hour of Blast Furnace/);

/** The default: every item over all buildings that can make it. */
export const DispensarySplit: Story = {
  args: { initial: { mode: "split", picks: {} } },
  play: async ({ canvasElement }) => {
    await expect(furnaces(canvasElement)).toHaveLength(3);
  },
};

/** Each item in one building, the strongest that can make it. */
export const DispensaryOneBuilding: Story = {
  args: { initial: { mode: "single", picks: {} } },
  play: async ({ canvasElement }) => {
    await expect(furnaces(canvasElement)).toHaveLength(1);
  },
};

/** Split overall, with Limestone overruled to one furnace, then cleared. */
export const DispensaryPickOneFurnace: Story = {
  args: { initial: { mode: "split", picks: {} } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pickFurnace = async () => {
      const cell = canvas
        .getByLabelText("Building for Limestone")
        .closest("td")!;
      await userEvent.click(within(cell).getByRole("combobox"));
      // Each building shows the food its workers eat.
      const furnace = await screen.findByRole("option", { name: /#10-6-22/ });
      await expect(
        within(furnace).getByAltText("Froxmash")
      ).toBeInTheDocument();
      await userEvent.click(furnace);
    };
    await pickFurnace();
    await expect(furnaces(canvasElement)).toHaveLength(1);
    await expect(
      canvas.getByLabelText("PP per hour of Blast Furnace L2 · #10-6-22")
    ).toBeVisible();

    await userEvent.click(
      canvas.getByRole("button", { name: "Clear 1 picked building" })
    );
    await expect(furnaces(canvasElement)).toHaveLength(3);
    await pickFurnace();
  },
};
