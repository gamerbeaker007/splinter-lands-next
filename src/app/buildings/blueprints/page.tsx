import BlueprintProductionCalculator from "@/components/buildings/BlueprintProductionCalculator";
import WithBuildingCatalog from "@/components/buildings/WithBuildingCatalog";
import { Container } from "@mui/material";

export default function BuildingBlueprintsPage() {
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <WithBuildingCatalog>
        {(catalog) => <BlueprintProductionCalculator catalog={catalog} />}
      </WithBuildingCatalog>
    </Container>
  );
}
