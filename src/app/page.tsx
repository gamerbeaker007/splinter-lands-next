"use client";

import ArticleSection from "@/components/articles/ArticleSection";
import DefaultPageTile from "@/components/DefaultPageTile";
import PlayerPageTile from "@/components/PlayerPageTile";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";

const spl_stats =
  "https://files.peakd.com/file/peakd-hive/beaker007/23tSKnFQVREdG5gFbEZFWqAYNMB6cREM9oMiy4asHybefQfoYw927KUivHGhGp3ycuiKD.png";

const defaultBoxHeight = 200;

const defaultBoxStyle = {
  height: defaultBoxHeight,
  maxWidth: 350,
  flexBasis: { xs: "100%", sm: "45%", md: "30%" },
  // flexGrow: 1,
};
export default function Home() {
  return (
    <Container maxWidth={false} sx={{ px: { xs: 2, md: 6, lg: 12 } }}>
      <Box display="flex" flexWrap="wrap" gap={4} mt={4}>
        <Box sx={defaultBoxStyle}>
          <DefaultPageTile
            title="Resource"
            href="/resource"
            image={"/images/home/resourcesOverview.png"}
          />
        </Box>
        <Box sx={defaultBoxStyle}>
          <DefaultPageTile
            title="Region Overview"
            href="/region-overview"
            image={"/images/home/regionOverview.png"}
          />
        </Box>
        <Box sx={defaultBoxStyle}>
          <DefaultPageTile
            title="Buildings"
            href="/buildings"
            image={"/images/buildings/arcane_dispensary.webp"}
          />
        </Box>
        <Box sx={defaultBoxStyle}>
          <PlayerPageTile />
        </Box>
        <Box sx={defaultBoxStyle}>
          <DefaultPageTile
            title="Player Efficiency"
            href="/player-efficiency"
            image={"/images/home/playerEfficiency.png"}
          />
        </Box>
        <Box sx={defaultBoxStyle}>
          <DefaultPageTile
            title="Land Planning"
            href="/planning"
            image={"/images/home/landPlanning.png"}
          />
        </Box>
        <Box sx={defaultBoxStyle}>
          <DefaultPageTile
            title="Land Manager"
            href="/land-manager"
            image={"/images/home/landManager.png"}
          />
        </Box>
        <Box sx={defaultBoxStyle}>
          <DefaultPageTile
            title="SPL Stats"
            href="https://spl-stats.com"
            image={spl_stats}
            newTab={true}
          />
        </Box>
      </Box>

      <Box mt={4} mb={4}>
        <ArticleSection />
      </Box>
    </Container>
  );
}
