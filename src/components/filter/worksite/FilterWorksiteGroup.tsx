import { worksiteTypeOptions } from "@/types/planner/primitives";
import { useFilters } from "@/lib/frontend/context/FilterContext";
import {
  resourceWorksiteMap,
  worksiteIconMap,
  WorksiteType,
} from "@/types/planner/primitives";
import {
  LAND_STATUS_ICON_SCALE,
  land_plot_status_resource_icon_url_placeholder,
  land_plot_status_ui_icon_url_placeholder,
  PLOT_STATUS_ICON_RESOURCES,
  PLOT_STATUS_UI_ICONS,
} from "@/lib/shared/statics_icon_urls";
import IconFilterGroup from "../shared/IconFilterGroup";

type Props = {
  options: string[];
};

const worksiteOrder: Record<string, number> = Object.fromEntries(
  worksiteTypeOptions.map((w, i) => [w, i])
);
/** Listed last, in this order, after every producing worksite. */
const TRAILING_WORKSITES = ["KEEP", "CASTLE", "Construction"];

/** Worksite filter order: producing worksites first, then keep/castle/construction. */
export function worksiteFilterRank(name: string): number {
  const trailing = TRAILING_WORKSITES.indexOf(name);
  if (trailing >= 0) return worksiteTypeOptions.length + 1 + trailing;
  return worksiteOrder[name] ?? worksiteTypeOptions.length;
}

export default function FilterWorksiteGroup({ options }: Props) {
  const { filters, setFilters } = useFilters();
  if (options.length === 0) return null;

  const sortedOptions = [...options].sort(
    (a, b) => worksiteFilterRank(a) - worksiteFilterRank(b)
  );

  const selected = Array.isArray(filters.filter_worksites)
    ? filters.filter_worksites
    : [];

  const onToggle = (name: string) => {
    const updated = selected.includes(name)
      ? selected.filter((item) => item !== name)
      : [...selected, name];
    setFilters((prev) => ({ ...prev, filter_worksites: updated }));
  };

  // The small plot-status icon of the worksite's resource, where SPL has one.
  const statusResource = (name: string) => {
    const produces = resourceWorksiteMap[name as WorksiteType];
    return produces && PLOT_STATUS_ICON_RESOURCES.includes(produces)
      ? produces
      : null;
  };

  const getImage = (name: string) => {
    const resource = statusResource(name);
    if (resource)
      return land_plot_status_resource_icon_url_placeholder.replace(
        "__NAME__",
        resource.toLowerCase()
      );
    // KEEP, CASTLE and plots under construction.
    const uiIcon = PLOT_STATUS_UI_ICONS[name];
    if (uiIcon)
      return land_plot_status_ui_icon_url_placeholder.replace(
        "__NAME__",
        uiIcon
      );
    // Anything else (an old Research Hut, ...) keeps its worksite image.
    return worksiteIconMap[name as WorksiteType] ?? "";
  };

  return (
    <IconFilterGroup
      label="Worksite"
      options={sortedOptions}
      selected={selected}
      onToggle={onToggle}
      getImage={getImage}
      getImageScale={(name) =>
        statusResource(name) ? LAND_STATUS_ICON_SCALE : 1
      }
    />
  );
}
