import WithBuildingCatalog from "@/components/buildings/WithBuildingCatalog";
import { ConversionPage } from "@/components/resource/conversion/ConversionPage";

export default function Conversion() {
  return (
    <WithBuildingCatalog>
      {(catalog) => <ConversionPage catalog={catalog} />}
    </WithBuildingCatalog>
  );
}
