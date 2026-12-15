import { getBuildingCatalog } from "@/lib/backend/services/buildingService";
import type { BuildingCatalog } from "@/lib/shared/buildings/building-catalog";
import { Skeleton, Stack } from "@mui/material";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

type Props = { children: (catalog: BuildingCatalog) => ReactNode };

async function CatalogContent({ children }: Props) {
  await connection();
  return children(await getBuildingCatalog());
}

/**
 * Server wrapper for the /buildings calculators: loads the building catalog
 * (SPL `/land/buildings/static`, server-cached) and hands it to the client
 * component.
 */
export default function WithBuildingCatalog({ children }: Props) {
  return (
    <Suspense
      fallback={
        <Stack spacing={2}>
          <Skeleton variant="text" width="50%" height={48} />
          <Skeleton variant="rounded" height={240} />
          <Skeleton variant="rounded" height={160} />
        </Stack>
      }
    >
      <CatalogContent>{children}</CatalogContent>
    </Suspense>
  );
}
