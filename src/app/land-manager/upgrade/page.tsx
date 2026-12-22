import UpgradeCalculatorPage from "@/components/land-manager/upgrade/UpgradeCalculatorPage";
import { getBuildingCatalog } from "@/lib/backend/services/buildingService";
import { Skeleton } from "@mui/material";
import { connection } from "next/server";
import { Suspense } from "react";

export const instant = false;

async function Content() {
  await connection();
  return <UpgradeCalculatorPage catalog={await getBuildingCatalog()} />;
}

export default function UpgradeCalculatorRoute() {
  return (
    <Suspense fallback={<Skeleton variant="rounded" height={240} />}>
      <Content />
    </Suspense>
  );
}
