import BuildingProductionCalculator from "@/components/buildings/BuildingProductionCalculator";
import WithBuildingCatalog from "@/components/buildings/WithBuildingCatalog";
import { Container } from "@mui/material";

export default function BuildingProductionPage() {
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <WithBuildingCatalog>
        {(catalog) => <BuildingProductionCalculator catalog={catalog} />}
      </WithBuildingCatalog>
    </Container>
  );
}
