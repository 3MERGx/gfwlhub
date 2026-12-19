"use client";

import { useEffect, useState } from "react";
import BackLink from "@/components/BackLink";

/** Where the games list keeps its search, filters, sort and page. */
export const GAMES_VIEW_KEY = "gfwl_games_view";

/** Back to wherever the visitor was, or else the games list as they left it. */
export default function BackToGames() {
  const [query, setQuery] = useState("");

  useEffect(() => {
    setQuery(sessionStorage.getItem(GAMES_VIEW_KEY) ?? "");
  }, []);

  return (
    <BackLink
      fallbackHref={query ? `/supported-games?${query}` : "/supported-games"}
      fallbackLabel="Games"
      className="mb-4"
    />
  );
}
