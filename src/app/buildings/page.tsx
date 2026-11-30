"use client";

import { Box, Card, CardContent, Container, Typography } from "@mui/material";
import Link from "next/link";

const cards = [
  {
    title: "Construction",
    subtitle:
      "Calculate the materials and Production Points for a new building.",
    image: "mill.webp",
    href: "/buildings/construction",
  },
  {
    title: "Level upgrades",
    subtitle: "Choose current and target levels to total upgrade requirements.",
    image: "foundry.webp",
    href: "/buildings/upgrades",
  },
  {
    title: "Production costs",
    subtitle: "Calculate ingredients for refined resources and crafted items.",
    image: "artifice_assembly.webp",
    href: "/buildings/production",
  },
  {
    title: "Production flow",
    subtitle:
      "Explore resource dependencies from worksites to finished products.",
    image: "sawmill.webp",
    href: "/buildings/flow",
  },
  {
    title: "Worksites",
    subtitle: "See each worksite, what it produces, and where it can be built.",
    image: "farm.webp",
    href: "/buildings/worksites",
  },
  {
    title: "Blueprints",
    subtitle:
      "Calculate the Production Points, food, and Research for blueprint orders.",
    image: "blueprint.png",
    href: "/buildings/blueprints",
  },
];

const imageUrl = (image: string) =>
  `/images/buildings/${encodeURIComponent(image)}`;

export default function BuildingsPage() {
  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Buildings & worksites
      </Typography>
      <Typography color="text.secondary" mb={3}>
        Plan building construction and production, or browse the Praetoria
        worksites.
      </Typography>
      <Box
        display="grid"
        gridTemplateColumns={{
          xs: "1fr",
          sm: "repeat(2, minmax(0, 1fr))",
          lg: "repeat(4, minmax(0, 1fr))",
        }}
        gap={3}
      >
        {cards.map((card) => (
          <Card
            key={card.href}
            component={Link}
            href={card.href}
            sx={{
              color: "inherit",
              textDecoration: "none",
              height: "100%",
              transition: "transform 150ms ease, box-shadow 150ms ease",
              "&:hover": { transform: "translateY(-3px)", boxShadow: 8 },
            }}
          >
            <Box
              component="img"
              src={imageUrl(card.image)}
              alt=""
              sx={{
                display: "block",
                width: "100%",
                height: 190,
                objectFit: "cover",
              }}
            />
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>
                {card.title}
              </Typography>
              <Typography color="text.secondary">{card.subtitle}</Typography>
            </CardContent>
          </Card>
        ))}
      </Box>
    </Container>
  );
}
