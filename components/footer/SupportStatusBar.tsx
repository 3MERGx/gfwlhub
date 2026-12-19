"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Game, SupportStatus } from "@/data/games";
import { usePusherChannel } from "@/hooks/usePusherChannel";
import { PUSHER_EVENTS } from "@/lib/pusher-client";
import { safeLog } from "@/lib/security";

const SEGMENTS: { status: SupportStatus; label: string; color: string }[] = [
  { status: "supported", label: "supported", color: "bg-link" },
  { status: "testing", label: "testing", color: "bg-amber-500" },
  {
    status: "unsupported",
    label: "unsupported",
    color: "bg-[rgb(var(--border-hover))]",
  },
];

const listHref = (status: string) => `/supported-games?status=${status}`;

/** How many games work right now. Each part opens that list of games. */
export default function SupportStatusBar() {
  const [games, setGames] = useState<Game[] | null>(null);
  const [failed, setFailed] = useState(false);

  const fetchGames = useCallback(async () => {
    try {
      const response = await fetch("/api/games", { cache: "no-store" });
      if (!response.ok) throw new Error(`Games request: ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Games response was not a list");
      setGames(data);
      setFailed(false);
    } catch (error) {
      safeLog.error("Error fetching games for the footer:", error);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void fetchGames();
  }, [fetchGames]);

  usePusherChannel(PUSHER_EVENTS.GAMES_UPDATED, () => {
    void fetchGames();
  });
  usePusherChannel(PUSHER_EVENTS.GAME_UPDATED, () => {
    void fetchGames();
  });

  // Without real numbers there is nothing honest to show.
  if ((failed && !games) || games?.length === 0) return null;

  const counts = SEGMENTS.map((segment) => ({
    ...segment,
    count: games?.filter((game) => game.status === segment.status).length ?? 0,
  }));

  return (
    <div className="bg-[rgb(var(--bg-card))]">
      <div className="container mx-auto px-4 py-6">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-lg font-semibold text-[rgb(var(--text-primary))]">
              {games
                ? `${counts[0].count} of ${games.length} games are supported`
                : "Checking game support..."}
            </p>
            <Link
              href={listHref("testing,unsupported")}
              className="press rounded-md bg-olive px-4 py-2 text-sm font-medium text-white hover:bg-olive-hover focus:outline-none focus:ring-2 focus:ring-link/40"
            >
              Help with the rest
            </Link>
          </div>

          {/* The labelled links below do the same, so the bar is mouse-only. */}
          <div className="mt-3 flex h-7 gap-1" aria-hidden>
            {games ? (
              counts
                .filter((segment) => segment.count > 0)
                .map((segment) => (
                  <Link
                    key={segment.status}
                    href={listHref(segment.status)}
                    tabIndex={-1}
                    title={`${segment.count} ${segment.label}`}
                    className="group flex min-w-3 items-center"
                    style={{ flex: `${segment.count} 0 0` }}
                  >
                    <span
                      className={`h-3 w-full rounded-sm transition-[height] group-hover:h-5 motion-reduce:transition-none ${segment.color}`}
                    />
                  </Link>
                ))
            ) : (
              <span className="h-3 w-full self-center rounded-sm bg-[rgb(var(--bg-card-alt))]" />
            )}
          </div>

          <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
            {counts.map((segment) => (
              <li key={segment.status}>
                <Link
                  href={listHref(segment.status)}
                  className="inline-flex items-center gap-1.5 rounded py-1 text-sm text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] hover:underline underline-offset-4 focus:outline-none focus:ring-2 focus:ring-link/40"
                >
                  <span
                    className={`h-2 w-2 rounded-sm ${segment.color}`}
                    aria-hidden
                  />
                  {games ? `${segment.count} ${segment.label}` : segment.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
