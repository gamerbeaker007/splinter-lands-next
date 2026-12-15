import ProductionFlow from "@/components/buildings/ProductionFlow";
import WithBuildingCatalog from "@/components/buildings/WithBuildingCatalog";
import { Container } from "@mui/material";

export default function ProductionFlowPage() {
  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <WithBuildingCatalog>
        {(catalog) => <ProductionFlow catalog={catalog} />}
      </WithBuildingCatalog>
    </Container>
  );
}
