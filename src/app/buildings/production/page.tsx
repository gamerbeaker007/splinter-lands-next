import BuildingProductionCalculator from "@/components/buildings/BuildingProductionCalculator";
import { Container } from "@mui/material";

export default function BuildingProductionPage() {
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <BuildingProductionCalculator />
    </Container>
  );
}
