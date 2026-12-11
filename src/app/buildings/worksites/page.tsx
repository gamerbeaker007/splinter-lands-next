import {
  buildingImageSrc,
  worksites,
} from "@/lib/shared/buildings/building-data";
import {
  Box,
  Card,
  CardContent,
  Container,
  Link as MuiLink,
  Typography,
} from "@mui/material";

export default function WorksitesPage() {
  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Worksites
      </Typography>
      <Typography color="text.secondary" mb={3}>
        Worksites extract resources from land. Natural plots take the worksite
        of their terrain, magical plots the one of their element, occupied plots
        an Outpost; a Shard Mine fits any of them. Keeps and Castles sit on
        kingdom plots and mint Trifoil Shards.
      </Typography>
      <Box
        display="grid"
        gridTemplateColumns={{
          xs: "1fr",
          sm: "repeat(2, minmax(0, 1fr))",
          md: "repeat(3, minmax(0, 1fr))",
          xl: "repeat(4, minmax(0, 1fr))",
        }}
        gap={3}
      >
        {worksites.map((worksite) => (
          <Card key={worksite.name} sx={{ height: "100%" }}>
            <Box
              component="img"
              src={buildingImageSrc(worksite.image)}
              alt=""
              sx={{
                display: "block",
                width: "100%",
                height: 190,
                objectFit: "cover",
              }}
            />
            <CardContent>
              <Typography variant="h6" component="h2">
                {worksite.name}
              </Typography>
              <Typography color="text.secondary" mb={1}>
                Produces: {worksite.resource}
              </Typography>
              <Typography variant="body2">
                Available plots: {worksite.plots}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>
      <Typography color="text.secondary" mt={3}>
        Production depends on worker cards, plot rarity, and boosts. Worksites
        cannot be leveled up, so production rates vary by plot and workers.{" "}
        <MuiLink
          href="https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/structures-and-resources/worksites/resource-production"
          target="_blank"
          rel="noreferrer"
        >
          Worksite production reference
        </MuiLink>
      </Typography>
    </Container>
  );
}
