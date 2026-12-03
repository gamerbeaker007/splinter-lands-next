import BuildingsPage from "@/components/land-manager/buildings/BuildingsPage";
import { getWorkOrderCatalog } from "@/lib/backend/services/buildingService";
import { Skeleton } from "@mui/material";
import { connection } from "next/server";
import { Suspense } from "react";

export const instant = false;

async function Content() {
  await connection();
  return <BuildingsPage catalog={await getWorkOrderCatalog()} />;
}

export default function BuildingsRoute() {
  return (
    <Suspense fallback={<Skeleton variant="rounded" height={240} />}>
      <Content />
    </Suspense>
  );
}
