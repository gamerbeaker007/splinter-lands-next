"use client";

import { usePlayer } from "@/lib/frontend/context/PlayerContext";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Keeps `?player=` and the selected player (PlayerInput) the same. An opened
 * link selects its player; picking another player rewrites the URL and drops
 * the other params, which belonged to the previous player.
 */
export function usePlayerUrlParam(): string {
  const { selectedPlayer, setSelectedPlayer } = usePlayer();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const urlPlayer = searchParams.get("player")?.trim().toLowerCase() ?? "";
  const search = searchParams.toString();
  const lastSelected = useRef<string | null>(null);

  useEffect(() => {
    // "" is also the value before localStorage is read: not a choice.
    const picked =
      !!lastSelected.current && lastSelected.current !== selectedPlayer;
    lastSelected.current = selectedPlayer;
    if (urlPlayer === selectedPlayer) return;
    if (urlPlayer && !picked) {
      setSelectedPlayer(urlPlayer);
      return;
    }
    const params = new URLSearchParams(urlPlayer ? "" : search);
    if (selectedPlayer) params.set("player", selectedPlayer);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [urlPlayer, selectedPlayer, setSelectedPlayer, search, router, pathname]);

  return urlPlayer || selectedPlayer;
}
