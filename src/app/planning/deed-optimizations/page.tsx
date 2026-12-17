import PlanningPageSkeleton from "@/app/planning/loading";
import DeedOptimizationContent from "@/components/planning/deed-optimization/DeedOptimizationContent";
import { getDailySPSRatio } from "@/lib/backend/actions/region/sps-actions";
import { connection } from "next/server";
import { Suspense } from "react";

async function DeedOptimizationTab() {
  await connection();
  // Shared data (server cache); the player's deeds are read in the browser.
  const spsRatio = await getDailySPSRatio();
  return <DeedOptimizationContent spsRatio={spsRatio} />;
}

export default function DeedOptimizationPage() {
  return (
    <Suspense fallback={<PlanningPageSkeleton />}>
      <DeedOptimizationTab />
    </Suspense>
  );
}
