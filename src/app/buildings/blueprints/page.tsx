import BlueprintProductionCalculator from "@/components/buildings/BlueprintProductionCalculator";
import { Container } from "@mui/material";

export default function BuildingBlueprintsPage() {
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <BlueprintProductionCalculator />
    </Container>
  );
}
