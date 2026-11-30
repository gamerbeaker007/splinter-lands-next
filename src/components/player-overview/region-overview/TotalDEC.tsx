import { formatCompactNumber } from "@/lib/formatters";
import { dec_icon_url } from "@/lib/shared/statics_icon_urls";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Avatar, IconButton, Tooltip, Typography } from "@mui/material";
import Box from "@mui/material/Box";
import React from "react";

type Props = {
  title: string;
  dec: number | null;
  explanation: string;
};

const TotalsDEC: React.FC<Props> = ({ title, dec, explanation }) => {
  return (
    <Box mt={2}>
      <Typography variant="h5">
        <Box
          display="flex"
          flexDirection={{ xs: "column", sm: "row" }} // vertical on xs, horizontal on sm+
          alignItems={{ xs: "flex-start", sm: "center" }}
          gap={1}
        >
          <Avatar src={dec_icon_url} sx={{ width: 75, height: 75 }} />
          <Box>{title}:</Box>
          <Box>
            {dec === null
              ? "Unavailable (ore mix or missing price)"
              : `${formatCompactNumber(dec)} /hr`}
          </Box>
          <Box>
            <Tooltip
              arrow
              placement="top-start"
              title={
                <Box sx={{ whiteSpace: "pre-line", maxWidth: 300 }}>
                  {explanation}
                </Box>
              }
            >
              <IconButton size="small">
                <Avatar
                  sx={{
                    width: 35,
                    height: 35,
                    bgcolor: "transparent",
                    color: "text.secondary",
                  }}
                >
                  <InfoOutlinedIcon />
                </Avatar>
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      </Typography>
    </Box>
  );
};

export default TotalsDEC;
