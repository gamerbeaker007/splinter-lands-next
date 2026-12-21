"use client";

import PageNavTabs from "@/components/ui/nav-tabs/PageNavTabs";
import { Box, Container } from "@mui/material";
import { ReactNode, Suspense } from "react";

type PlanningLayoutProps = {
  children: ReactNode;
};

const pages = [
  { key: "planning", label: "Planning", path: "/planning" },
  {
    key: "deed-optimizations",
    label: "Deed Optimizations",
    path: "/planning/deed-optimizations",
  },
];

export default function PlanningLayout({ children }: PlanningLayoutProps) {
  return (
    <>
      <Suspense fallback={<Box sx={{ height: 48 }} />}>
        <PageNavTabs pages={pages} />
      </Suspense>
      <Container maxWidth={false} sx={{ px: { xs: 1, md: 3, lg: 6 } }}>
        {children}
      </Container>
    </>
  );
}
