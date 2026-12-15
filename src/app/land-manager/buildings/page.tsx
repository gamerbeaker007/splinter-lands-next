import BuildingsPage from "@/components/land-manager/buildings/BuildingsPage";
import { getWorkOrderCatalog } from "@/lib/backend/services/buildingService";
import { getRegionOptions } from "@/lib/backend/services/regionService";
import { Skeleton } from "@mui/material";
import { connection } from "next/server";
import { Suspense } from "react";

export const instant = false;

async function Content() {
  await connection();
  const [catalog, regions] = await Promise.all([
    getWorkOrderCatalog(),
    getRegionOptions(),
  ]);
  return <BuildingsPage catalog={catalog} regions={regions} />;
}

export default function BuildingsRoute() {
  return (
    <Suspense fallback={<Skeleton variant="rounded" height={240} />}>
      <Content />
    </Suspense>
  );
}
