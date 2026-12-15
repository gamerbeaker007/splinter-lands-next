import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import { resourceRank } from "@/lib/shared/resourceGroups";
import { TAX_RATE } from "@/lib/shared/statics";
import { CSSSize } from "@/types/cssSize";
import { WorksiteType } from "@/types/planner";
import { PlannerProductionInfo, ResourceWithDEC } from "@/types/productionInfo";
import { Box, Tooltip, Typography } from "@mui/material";
import Image from "next/image";
import React from "react";
import OreEstimateWarning, { isEstimatedOre } from "./OreEstimateWarning";
import TaxWarning from "./TaxWarning";

type Props = {
  worksiteType: WorksiteType;
  productionInfo: PlannerProductionInfo;
  pos?: { x?: CSSSize; y?: CSSSize; w?: CSSSize };
};

/** Taxed resources listed on the tile; the rest sit behind "Show more". */
export const TAX_ROWS_SHOWN = 4;

const fontSize = "1.0rem";
const iconSize = 25;
const fontColor = "common.white";

const byResourceOrder = (a: ResourceWithDEC, b: ResourceWithDEC) =>
  resourceRank(a.resource) - resourceRank(b.resource);

/** Keep / castle income: TRIFOIL first, then the taxed resources by value. */
function sortTaxProduce(rows: readonly ResourceWithDEC[]): ResourceWithDEC[] {
  const isTrifoil = (row: ResourceWithDEC) =>
    String(row.resource) === "TRIFOIL";
  const trifoil = rows.filter(isTrifoil);
  const taxed = rows
    .filter((row) => !isTrifoil(row))
    .sort((a, b) => b.sellPriceDEC - a.sellPriceDEC);
  return [...trifoil, ...taxed];
}

function ResourceRow({
  row,
  suffix,
  color = fontColor,
  oreRows,
}: {
  row: ResourceWithDEC;
  suffix: string;
  color?: string;
  /** For the ORE total: the estimated split behind it. */
  oreRows?: readonly ResourceWithDEC[];
}) {
  const icon = resourceIconSrc(row.resource);
  return (
    <Box display="flex" alignItems="center" gap={0.5} mb={0.5} ml={1}>
      {icon ? (
        <Image
          src={icon}
          alt={row.resource}
          width={iconSize}
          height={iconSize}
        />
      ) : (
        <Typography fontSize={fontSize} color={color}>
          {row.resource}
        </Typography>
      )}
      <Typography fontSize={fontSize} color={color}>
        {row.amount.toFixed(3)} {suffix}
      </Typography>
      {oreRows && <OreEstimateWarning rows={oreRows} />}
    </Box>
  );
}

export const ResourceOutput: React.FC<Props> = ({
  worksiteType,
  productionInfo,
  pos,
}) => {
  const { x = "0px", y = "0px", w = "auto" } = pos || {};

  const isTax = worksiteType === "CASTLE" || worksiteType === "KEEP";
  const consumeSuffix = isTax ? "" : "/h";

  const produce = isTax
    ? sortTaxProduce(productionInfo.produce ?? [])
    : [...(productionInfo.produce ?? [])].sort(byResourceOrder);
  // An ore mine: the total ore is exact, its split into ores an estimate.
  const oreRows = isTax
    ? []
    : produce.filter((r) => isEstimatedOre(r.resource));
  const oreTotal: ResourceWithDEC | null =
    oreRows.length > 0
      ? {
          resource: "ORE" as ResourceWithDEC["resource"],
          amount: oreRows.reduce((sum, r) => sum + r.amount, 0),
          buyPriceDEC: 0,
          sellPriceDEC: 0,
        }
      : null;
  const consume = [...(productionInfo.consume ?? [])].sort(byResourceOrder);

  const shown = isTax ? produce.slice(0, TAX_ROWS_SHOWN) : produce;
  const hidden = produce.length - shown.length;

  return (
    <Box
      borderRadius={1}
      sx={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        zIndex: 2,
      }}
    >
      <Box display="flex" flexDirection="column" width="100%">
        <Box>
          <Typography
            fontSize="1.0rem"
            fontWeight="bold"
            color={fontColor}
            display="flex"
            alignItems="center"
            gap={0.5}
          >
            Produce:
            {isTax && <TaxWarning />}
          </Typography>
          {!isTax && (
            <Typography
              variant="caption"
              color="grey.400"
              display="block"
              mb={0.5}
            >
              (incl. {TAX_RATE * 100}% tax)
            </Typography>
          )}

          {oreTotal ? (
            <ResourceRow row={oreTotal} suffix="/h" oreRows={oreRows} />
          ) : (
            shown.map((row) => (
              <ResourceRow key={row.resource} row={row} suffix="/h" />
            ))
          )}

          {hidden > 0 && (
            <Tooltip
              arrow
              placement="right"
              title={
                <Box>
                  <Typography variant="subtitle2" fontWeight={700} mb={0.5}>
                    All income per hour
                  </Typography>
                  {produce.map((row) => (
                    <ResourceRow
                      key={row.resource}
                      row={row}
                      suffix="/h"
                      color="inherit"
                    />
                  ))}
                </Box>
              }
            >
              <Typography
                fontSize="0.9rem"
                color="info.light"
                ml={1}
                mb={0.5}
                sx={{
                  cursor: "help",
                  textDecoration: "underline dotted",
                  textUnderlineOffset: 3,
                }}
              >
                Show more (+{hidden})
              </Typography>
            </Tooltip>
          )}
        </Box>

        <Box>
          <Typography
            fontSize="1.0rem"
            fontWeight="bold"
            color={fontColor}
            mb={0.5}
          >
            Consume:
          </Typography>

          {consume.map((row) => (
            <ResourceRow key={row.resource} row={row} suffix={consumeSuffix} />
          ))}
        </Box>
      </Box>
    </Box>
  );
};
