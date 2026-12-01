import BuildingCostCalculator from "@/components/buildings/BuildingCostCalculator";
import WithBuildingCatalog from "@/components/buildings/WithBuildingCatalog";
import { Container } from "@mui/material";

export default function BuildingConstructionPage() {
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <WithBuildingCatalog>
        {(catalog) => (
          <BuildingCostCalculator catalog={catalog} mode="construction" />
        )}
      </WithBuildingCatalog>
    </Container>
  );
}
