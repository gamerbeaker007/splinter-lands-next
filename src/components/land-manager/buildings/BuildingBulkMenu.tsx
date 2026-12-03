"use client";

import { ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import { Box, Button, Menu, MenuItem, Typography } from "@mui/material";
import { type MouseEvent, useState } from "react";

interface Props {
  filteredCount: number;
  disabled: boolean;
  onOpenSettings: () => void;
}

export default function BuildingBulkMenu({
  filteredCount,
  disabled,
  onOpenSettings,
}: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = Boolean(anchor);
  const closeMenu = () => setAnchor(null);

  return (
    <>
      <Button
        fullWidth
        sx={{ minWidth: 0, whiteSpace: "nowrap" }}
        variant="outlined"
        endIcon={<ExpandMoreIcon />}
        onClick={(e: MouseEvent<HTMLElement>) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={open ? "true" : undefined}
      >
        Bulk operations
      </Button>
      <Menu anchorEl={anchor} open={open} onClose={closeMenu}>
        <Box sx={{ px: 2, py: 0.75 }}>
          <Typography variant="caption" color="text.secondary">
            Actions for {filteredCount} filtered building
            {filteredCount === 1 ? "" : "s"}
          </Typography>
        </Box>
        <MenuItem
          disabled={disabled || filteredCount === 0}
          onClick={() => {
            closeMenu();
            onOpenSettings();
          }}
        >
          Building settings ({filteredCount})
        </MenuItem>
      </Menu>
    </>
  );
}
