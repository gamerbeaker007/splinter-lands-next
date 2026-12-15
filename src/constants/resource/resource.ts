export const RESOURCES = [
  "GRAIN",
  "WOOD",
  "STONE",
  "IRON",
  "RESEARCH",
  "AURA",
  "TAX",
  "VOUCHER",
  "SPS",
  "DEC",
  "CINDER",
] as const;
export type Resource = (typeof RESOURCES)[number];
