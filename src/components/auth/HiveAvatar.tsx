import { Avatar } from "@mui/material";
import Image from "next/image";

interface HiveAvatarProps {
  username: string;
  size?: number;
}

export default function HiveAvatar({ username, size = 32 }: HiveAvatarProps) {
  return (
    <Avatar sx={{ width: size, height: size }}>
      <Image
        src={`https://images.hive.blog/u/${username}/avatar`}
        alt={username}
        width={size}
        height={size}
      />
    </Avatar>
  );
}
