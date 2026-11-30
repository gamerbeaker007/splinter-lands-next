export interface RegionSummary {
  region_uid: string | number;
  resource: string;
  totalBasePP: number;
  totalBoostedPP: number;
  countPlots: Record<string, number>;
  countIsConstruction: Record<string, number>;
  production: Record<string, number>;
  consumption: Record<string, number>;
  netResource: Record<string, number>;
  netAdjustedResource: Record<string, number>; //resource after tax and tranfer fees
}

export interface RegionTaxSummary {
  region_uid: string;
  tract_number: number;
  type: string;
  capture_rate: number;
  total_tax_dec: number;
  resources: Record<string, string | number>[];
}

export interface RegionTotals {
  dec: Record<string, number | null>;
  totalDEC: number | null;
  netAdjustedResource: Record<string, number>;
  resourceCounts: Record<string, number>;
  resourceCountsIsConstruction: Record<string, number>;
}

export type PlayerRegionDataType = {
  regionSummary: RegionSummary[];
  totals: RegionTotals;
};
