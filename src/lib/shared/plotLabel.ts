interface PlotLocation {
  /** SPL's territory name, e.g. "Wild Northeast". */
  territory: string | null | undefined;
  /** "PR-WNE-95": its territory code stands in when the name is missing. */
  region_uid: string | null | undefined;
  region_number: number | null | undefined;
  tract_number: number | null | undefined;
  plot_number: number | null | undefined;
}

const pad = (n: number | null | undefined, digits: number) =>
  String(n ?? 0).padStart(digits, "0");

/**
 * A plot's label everywhere in the Land Manager: the territory's first letter,
 * region (3 digits), tract (2) and plot (3), e.g. "W-095-07-100".
 */
export function formatPlotLabel(plot: PlotLocation): string {
  const territory = plot.territory?.trim() || plot.region_uid?.split("-")[1];
  const letter = territory?.charAt(0).toUpperCase() || "?";
  return `${letter}-${pad(plot.region_number, 3)}-${pad(plot.tract_number, 2)}-${pad(plot.plot_number, 3)}`;
}
