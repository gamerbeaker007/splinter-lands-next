import { ResourceIconImage } from "@/components/resource/ResourceLabel";
import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import { Box, Typography } from "@mui/material";

type Props = {
  resource: string;
  width: number;
  height: number;
};

export function PoolIcon({ resource, width }: Props) {
  return (
    <Box display={"flex"} flexWrap={"wrap"} alignItems={"center"}>
      <ResourceIconImage symbol="DEC" size={width} />
      <Typography ml={1} mr={1} fontSize={Math.min(width, 24)}>
        -
      </Typography>
      {resourceIconSrc(resource) ? (
        <ResourceIconImage symbol={resource} size={width} />
      ) : (
        <Typography>{resource}</Typography>
      )}
    </Box>
  );
}
