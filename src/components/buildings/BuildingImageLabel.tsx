import { Box, Typography } from "@mui/material";
import { buildingImageSrc } from "@/lib/shared/buildings/building-data";

type Props = {
  image: string;
  label: string;
  size?: number;
};

export default function BuildingImageLabel({ image, label, size = 36 }: Props) {
  return (
    <Box display="flex" alignItems="center" gap={1} minWidth={0}>
      <Box
        component="img"
        src={buildingImageSrc(image)}
        alt=""
        aria-hidden="true"
        sx={{
          width: size,
          height: size,
          objectFit: "contain",
          flexShrink: 0,
          borderRadius: 0.5,
        }}
      />
      <Typography variant="body2" noWrap>
        {label}
      </Typography>
    </Box>
  );
}
