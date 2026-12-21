"use client";

import {
  Box,
  MenuItem,
  Select,
  SelectChangeEvent,
  Tabs,
  useMediaQuery,
} from "@mui/material";
import { usePathname, useRouter } from "next/navigation";
import GlowingTab from "@/components/ui/GlowingTab";

type PageNavItem = {
  key: string;
  label: string;
  path: string;
  image?: string;
};

type PageNavTabsProps = {
  pages: PageNavItem[];
  basePath?: string;
};

export default function PageNavTabs({
  pages,
  basePath = "",
}: PageNavTabsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useMediaQuery("(max-width:600px)");
  const isShort = useMediaQuery("(max-height: 420px)");
  const compact = isMobile || isShort;

  // Find current active tab based on pathname.
  // Sort by path length descending so more specific paths (e.g. /planning/playground)
  // match before their parent (/planning).
  const indexedPages = pages.map((page, i) => ({ page, i }));
  indexedPages.sort((a, b) => b.page.path.length - a.page.path.length);
  const match = indexedPages.find(({ page }) => {
    const fullPath = basePath ? `${basePath}${page.path}` : page.path;
    return (
      pathname === fullPath ||
      pathname.startsWith(`${fullPath}/`) ||
      pathname.startsWith(`${fullPath}?`)
    );
  });
  const value = match?.i ?? 0;

  const handleSelectChange = (event: SelectChangeEvent) => {
    const page = pages.find((p) => p.label === event.target.value);
    if (page) {
      const fullPath = basePath ? `${basePath}${page.path}` : page.path;
      router.push(fullPath);
    }
  };

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    const page = pages[newValue];
    if (page) {
      const fullPath = basePath ? `${basePath}${page.path}` : page.path;
      router.push(fullPath);
    }
  };

  const pageLabel = (page: PageNavItem, size = 24) => (
    <Box display="flex" alignItems="center" gap={0.75}>
      {page.image && (
        <Box
          component="img"
          src={page.image}
          alt=""
          aria-hidden="true"
          sx={{
            width: size,
            height: size,
            objectFit: "contain",
            flexShrink: 0,
          }}
        />
      )}
      <span>{page.label}</span>
    </Box>
  );

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: compact ? "flex-start" : "center",
        position: "sticky",
        top: 0,
        zIndex: 1100,
        borderBottom: `1px solid var(--mui-palette-divider)`,
        backgroundColor: "var(--mui-palette-background-default)",
      }}
    >
      {compact ? (
        <Box sx={{ width: "100%", px: 1 }}>
          <Select
            value={pages[value]?.label || ""}
            onChange={handleSelectChange}
            size="small"
            sx={{
              mt: 0.5,
              mb: 0.5,
              width: "95%",
              minWidth: 200,
              maxWidth: 300,
            }}
          >
            {pages.map((page) => (
              <MenuItem key={page.key} value={page.label} sx={{ gap: 1 }}>
                {pageLabel(page, 30)}
              </MenuItem>
            ))}
          </Select>
        </Box>
      ) : (
        <Tabs
          value={value}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          sx={{
            minHeight: compact ? 22 : 36,
          }}
        >
          {pages.map((page) => (
            <GlowingTab
              key={page.key}
              label={pageLabel(page)}
              sx={{ textTransform: "none" }}
            />
          ))}
        </Tabs>
      )}
    </Box>
  );
}
