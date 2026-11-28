import BuildingCostCalculator from "@/components/buildings/BuildingCostCalculator";
import { Container } from "@mui/material";

export default function BuildingConstructionPage() {
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <BuildingCostCalculator mode="construction" />
    </Container>
  );
}
