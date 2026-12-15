import { useFilters } from "@/lib/frontend/context/FilterContext";
import { buildingDefinitions } from "@/lib/shared/buildings/building-data";
import {
  LAND_STATUS_ICON_SCALE,
  land_building_type_icon_url_placeholder,
} from "@/lib/shared/statics_icon_urls";
import IconFilterGroup from "../shared/IconFilterGroup";

type Props = {
  /** SPL `building_type` shorthands present in the data (e.g. "mill"). */
  options: string[];
};

const byShorthand = new Map<string, (typeof buildingDefinitions)[number]>(
  buildingDefinitions.map((b) => [b.shorthand, b])
);
const buildingOrder = new Map<string, number>(
  buildingDefinitions.map((b, i) => [b.shorthand, i])
);

export default function FilterBuildingGroup({ options }: Props) {
  const { filters, setFilters } = useFilters();
  if (options.length === 0) return null;

  const sortedOptions = [...options].sort(
    (a, b) =>
      (buildingOrder.get(a) ?? Infinity) - (buildingOrder.get(b) ?? Infinity)
  );

  const selected = Array.isArray(filters.filter_buildings)
    ? filters.filter_buildings
    : [];

  const onToggle = (name: string) => {
    const updated = selected.includes(name)
      ? selected.filter((item) => item !== name)
      : [...selected, name];
    setFilters((prev) => ({ ...prev, filter_buildings: updated }));
  };

  return (
    <IconFilterGroup
      label="Building"
      options={sortedOptions}
      selected={selected}
      onToggle={onToggle}
      getImage={(name) =>
        // Every known building type has a small SPL icon named by shorthand.
        byShorthand.has(name)
          ? land_building_type_icon_url_placeholder.replace("__NAME__", name)
          : ""
      }
      getImageScale={(name) =>
        byShorthand.has(name) ? LAND_STATUS_ICON_SCALE : 1
      }
      getLabel={(name) => byShorthand.get(name)?.name ?? name}
    />
  );
}
