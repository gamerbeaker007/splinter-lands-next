"use client";

import PageNavTabs from "@/components/ui/nav-tabs/PageNavTabs";
import { usePageTitle } from "@/lib/frontend/context/PageTitleContext";
import { buildingImageSrc } from "@/lib/shared/buildings/building-data";
import { Box } from "@mui/material";
import { ReactNode, Suspense } from "react";

type BuildingsLayoutProps = {
  children: ReactNode;
};

const pages = [
  {
    key: "overview",
    label: "Overview",
    path: "/buildings",
    image: "/images/buildings/arcane_dispensary.webp",
  },
  {
    key: "upgrades",
    label: "Building upgrades",
    path: "/buildings/upgrades",
    image: "/images/buildings/foundry.webp",
  },
  {
    key: "production",
    label: "Production costs",
    path: "/buildings/production",
    image: "/images/buildings/artifice_assembly.webp",
  },
  {
    key: "flow",
    label: "Production flow",
    path: "/buildings/flow",
    image: "/images/buildings/sawmill.webp",
  },
  {
    key: "worksites",
    label: "Worksites",
    path: "/buildings/worksites",
    image: buildingImageSrc("farm.webp"),
  },
];

export default function BuildingsLayout({ children }: BuildingsLayoutProps) {
  usePageTitle("Buildings");

  return (
    <>
      <Suspense fallback={<Box sx={{ height: 48 }} />}>
        <PageNavTabs pages={pages} />
      </Suspense>
      {children}
    </>
  );
}
