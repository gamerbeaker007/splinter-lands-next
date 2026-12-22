import { toRomanNumeral } from "@/lib/shared/romanNumeral";
import { Box, Tooltip } from "@mui/material";

type Props = {
  level: number;
  underConstruction: boolean;
};

/** The building's level as a Roman numeral, in the card's bottom-right corner. */
export function BuildingLevel({ level, underConstruction }: Props) {
  const title = `Building level ${level}${underConstruction ? " (under construction)" : ""}`;
  return (
    <Tooltip title={title}>
      <Box
        role="img"
        aria-label={title}
        sx={{
          position: "absolute",
          right: 15,
          bottom: 15,
          zIndex: 2,
          minWidth: 48,
          px: 1.25,
          py: 0.5,
          borderRadius: 1,
          border: "1px solid rgba(255, 255, 255, 0.5)",
          bgcolor: "rgba(0, 0, 0, 0.65)",
          color: "common.white",
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: "1.75rem",
          fontWeight: "bold",
          lineHeight: 1.2,
          textAlign: "center",
        }}
      >
        {toRomanNumeral(level)}
      </Box>
    </Tooltip>
  );
}
