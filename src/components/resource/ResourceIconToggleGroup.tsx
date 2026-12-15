"use client";

import { groupResources } from "@/lib/shared/resourceGroups";
import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import {
  Box,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";

type Option<T extends string> = {
  value: T;
  resource: string;
  label: string;
  image?: string;
};

function IconButtons<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly Option<T>[];
  value: T[];
  onChange: (value: T[]) => void;
  label: string;
}) {
  return (
    <ToggleButtonGroup
      value={value}
      onChange={(_, selected: T[]) => onChange(selected)}
      aria-label={label}
      size="small"
      sx={{ display: "flex", flexWrap: "wrap", maxWidth: "100%" }}
    >
      {options.map((option) => {
        const src = option.image ?? resourceIconSrc(option.resource);
        return (
          <Tooltip key={option.value} title={option.label}>
            <ToggleButton
              value={option.value}
              aria-label={option.label}
              sx={{ p: 0.75 }}
            >
              {src ? (
                <Box
                  component="img"
                  src={src}
                  alt=""
                  sx={{ width: 30, height: 30, objectFit: "contain" }}
                />
              ) : (
                option.resource
              )}
            </ToggleButton>
          </Tooltip>
        );
      })}
    </ToggleButtonGroup>
  );
}

/**
 * Icon toggles for resources. `grouped` splits them into resource groups
 * (base, magical, elemental food/stone, refined, other), one row each.
 */
export function ResourceIconToggleGroup<T extends string>({
  options,
  value,
  onChange,
  label,
  grouped = false,
  justifyContent = "center",
}: {
  /** `image` overrides the icon looked up from `resource`. */
  options: readonly Option<T>[];
  value: T[];
  onChange: (value: T[]) => void;
  label: string;
  grouped?: boolean;
  /** Placement of the groups in their row. */
  justifyContent?: "center" | "flex-start";
}) {
  if (!grouped) {
    return (
      <IconButtons
        options={options}
        value={value}
        onChange={onChange}
        label={label}
      />
    );
  }

  const groups = groupResources([...new Set(options.map((o) => o.resource))]);

  return (
    <Box display="flex" flexWrap="wrap" gap={2} justifyContent={justifyContent}>
      {groups.map((group) => {
        const groupOptions = group.symbols.flatMap((symbol) =>
          options.filter((o) => o.resource === symbol)
        );
        const groupValues = new Set(groupOptions.map((o) => o.value));
        return (
          <Box key={group.id}>
            <Typography
              variant="caption"
              color="text.secondary"
              display="block"
              mb={0.5}
            >
              {group.label}
            </Typography>
            <IconButtons
              options={groupOptions}
              value={value.filter((v) => groupValues.has(v))}
              onChange={(selected) => {
                const keep = value.filter((v) => !groupValues.has(v));
                const next = new Set([...keep, ...selected]);
                onChange(
                  options.map((o) => o.value).filter((v) => next.has(v))
                );
              }}
              label={`${label}: ${group.label}`}
            />
          </Box>
        );
      })}
    </Box>
  );
}
