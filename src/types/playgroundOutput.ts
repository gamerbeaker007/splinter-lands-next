import { Resource } from "@/constants/resource/resource";

export type PlaygroundSummary = {
  totalBasePP: number;
  totalBoostedPP: number;
  perResource: Record<
    Resource | "ORE",
    {
      pp: number;
      produced: number;
      consumed: number;
      net: number;
    }
  >;
  totalNetDEC: number | null;
  unsupportedWorksites: number;
};
