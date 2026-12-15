// components/ResourceInput.tsx
import { Box, TextField, Typography } from "@mui/material";
import { splSymbolNames } from "@/lib/shared/buildings/building-data";
import { resourceIconSrc } from "./calculatorResources";

type Props = {
  resource: string;
  value: number;
  onChange: (value: number) => void;
};

export function ResourceInput({ resource, value, onChange }: Props) {
  return (
    <Box
      display="flex"
      flexDirection="column"
      alignItems="center"
      minWidth={75}
      gap={1}
    >
      {resourceIconSrc(resource) && (
        <Box
          component="img"
          src={resourceIconSrc(resource)}
          alt=""
          sx={{ width: 75, height: 75, objectFit: "contain" }}
        />
      )}
      <Typography variant="subtitle2">
        {splSymbolNames[resource] ?? resource}
      </Typography>
      <TextField
        type="text"
        value={value.toString()}
        onChange={(e) => {
          const val = parseFloat(e.target.value);
          onChange(isNaN(val) ? 0 : val);
        }}
        size="small"
        sx={{
          width: "150px",
          "& input": {
            fontSize: "0.8rem",
            textAlign: "center",
          },
        }}
        slotProps={{
          input: {
            inputMode: "decimal",
          },
          htmlInput: { "aria-label": `${resource} amount` },
        }}
      />
    </Box>
  );
}
