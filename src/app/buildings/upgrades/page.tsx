import BuildingCostCalculator from "@/components/buildings/BuildingCostCalculator";
import { Container } from "@mui/material";

export default function BuildingUpgradesPage() {
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <BuildingCostCalculator mode="upgrade" />
    </Container>
  );
}
