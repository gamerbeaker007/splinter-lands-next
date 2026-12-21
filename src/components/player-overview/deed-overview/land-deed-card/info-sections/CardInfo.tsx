import {
  determineCardInfo,
  determineCardMaxBCX,
  determineLandBoosts,
} from "@/lib/utils/cardUtil";
import { CSSSize } from "@/types/cssSize";
import { cardFoilOptions } from "@/types/planner";
import { SplCardDetails } from "@/types/splCardDetails";
import { StakedAssets } from "@/types/stakedAssets";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Box, Button, Typography } from "@mui/material";
import { useState } from "react";
import CardTile from "@/components/land/card/CardTile";

export type Props = {
  stakedAssets: StakedAssets;
  cardDetails: SplCardDetails[];
  pos?: { x?: CSSSize; y?: CSSSize; w?: CSSSize };
};

export const CardInfo: React.FC<Props> = ({
  stakedAssets,
  cardDetails,
  pos = { x: "0px", y: "0px", w: "auto" },
}) => {
  const { x, y, w } = pos;
  const [page, setPage] = useState(0);
  const cards = (stakedAssets?.cards ?? []).filter(
    (card) =>
      determineCardInfo(card.card_detail_id, cardDetails).name !== "Runi"
  );
  const pageCount = Math.ceil(cards.length / 5);
  const currentPage = Math.min(page, Math.max(0, pageCount - 1));

  return (
    <Box
      sx={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        textAlign: "center",
      }}
    >
      <Box sx={{ overflow: "hidden" }}>
        <Box
          sx={{
            display: "flex",
            gap: 1,
            transform: `translateX(-${currentPage * 465}px)`,
            transition: "transform 250ms ease",
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          }}
        >
          {cards.map((card, index) => {
            const { name, rarity } = determineCardInfo(
              card.card_detail_id,
              cardDetails
            );

            const max_bcx = determineCardMaxBCX(
              card.card_set,
              rarity,
              card.foil
            );

            // From the card details, not the set: non-land cards (ElectroFox,
            // Lumina Lightweaver) have land abilities too.
            const landBoost = determineLandBoosts(
              rarity,
              cardFoilOptions[card.foil],
              card.bcx,
              cardDetails.find((cd) => cd.id === card.card_detail_id)
            );

            return (
              <Box
                key={card.uid}
                inert={
                  index < currentPage * 5 || index >= (currentPage + 1) * 5
                }
                sx={{ flex: "0 0 85px" }}
              >
                <CardTile
                  name={name}
                  rarity={rarity}
                  edition={card.edition}
                  foil={card.foil}
                  terrain_boost={Number(card.terrain_boost)}
                  actual_bcx={card.bcx}
                  max_bcx={max_bcx}
                  base_pp={Number(card.base_pp_after_cap)}
                  boosted_pp={Number(card.total_harvest_pp)}
                  uid={card.uid}
                  landBoosts={landBoost}
                />
              </Box>
            );
          })}
        </Box>
      </Box>
      {cards.length > 5 && (
        <Box
          display="flex"
          justifyContent="center"
          alignItems="center"
          gap={1}
          sx={{
            height: 21,
            bgcolor: "rgba(20, 23, 28, 0.9)",
            borderRadius: "0 0 6px 6px",
          }}
        >
          <Button
            size="small"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
            startIcon={<ChevronLeftIcon />}
            sx={{
              minHeight: 0,
              py: 0,
              px: 1,
              lineHeight: 1,
              fontSize: "0.75rem",
              "& .MuiButton-startIcon": { mr: 0, ml: -0.5 },
              "& .MuiSvgIcon-root": { fontSize: 16 },
            }}
          >
            Previous
          </Button>
          <Typography
            aria-live="polite"
            sx={{
              color: "common.white",
              fontSize: "0.75rem",
              fontWeight: 600,
              minWidth: 42,
            }}
          >
            {currentPage + 1} / {pageCount}
          </Typography>
          <Button
            size="small"
            disabled={currentPage === pageCount - 1}
            onClick={() => setPage(currentPage + 1)}
            endIcon={<ChevronRightIcon />}
            sx={{
              minHeight: 0,
              py: 0,
              px: 1,
              lineHeight: 1,
              fontSize: "0.75rem",
              "& .MuiButton-endIcon": { ml: 0, mr: -0.5 },
              "& .MuiSvgIcon-root": { fontSize: 16 },
            }}
          >
            More
          </Button>
        </Box>
      )}
    </Box>
  );
};
