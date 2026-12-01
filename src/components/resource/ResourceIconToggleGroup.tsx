"use client";

import { RESOURCE_ICON_MAP } from "@/lib/shared/statics";
import { Box, ToggleButton, ToggleButtonGroup, Tooltip } from "@mui/material";
import Image from "next/image";

export function ResourceIconToggleGroup<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  /** `image` overrides the icon looked up from `resource`. */
  options: readonly {
    value: T;
    resource: string;
    label: string;
    image?: string;
  }[];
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
      {options.map((option) => (
        <Tooltip key={option.value} title={option.label}>
          <ToggleButton
            value={option.value}
            aria-label={option.label}
            sx={{ p: 0.75 }}
          >
            {option.image ? (
              <Box
                component="img"
                src={option.image}
                alt=""
                sx={{ width: 30, height: 30, objectFit: "contain" }}
              />
            ) : RESOURCE_ICON_MAP[option.resource] ? (
              <Image
                src={RESOURCE_ICON_MAP[option.resource]}
                alt=""
                width={30}
                height={30}
              />
            ) : (
              option.resource
            )}
          </ToggleButton>
        </Tooltip>
      ))}
    </ToggleButtonGroup>
  );
}
