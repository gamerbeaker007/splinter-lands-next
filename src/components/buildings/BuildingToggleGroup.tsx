import {
  buildingImageSrc,
  buildingDefinitions,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import {
  Box,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";

type Props = {
  label: string;
  value: BuildingId;
  onChange: (value: BuildingId) => void;
};

export default function BuildingToggleGroup({ label, value, onChange }: Props) {
  return (
    <Box sx={{ gridColumn: "1 / -1" }}>
      <Typography variant="body2" color="text.secondary" mb={1}>
        {label}
      </Typography>
      <ToggleButtonGroup
        exclusive
        value={value}
        aria-label={label}
        onChange={(_, next: BuildingId | null) => {
          if (next !== null) onChange(next);
        }}
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            sm: "repeat(4, minmax(0, 1fr))",
            md: "repeat(8, minmax(0, 1fr))",
          },
          gap: 1,
          "& .MuiToggleButtonGroup-grouped": {
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            margin: 0,
          },
        }}
      >
        {buildingDefinitions.map((item) => (
          <ToggleButton
            key={item.id}
            value={item.id}
            sx={{
              flexDirection: "column",
              gap: 0.5,
              minWidth: 0,
              p: 0.5,
              textTransform: "none",
            }}
          >
            <Box
              component="img"
              src={buildingImageSrc(item.image)}
              alt=""
              aria-hidden="true"
              sx={{ width: 60, height: 60, objectFit: "contain" }}
            />
            <Typography
              component="span"
              sx={{
                fontSize: "0.85rem",
                lineHeight: 1.2,
                minHeight: "2.4em",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflowWrap: "anywhere",
              }}
            >
              {item.name}
            </Typography>
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
}
