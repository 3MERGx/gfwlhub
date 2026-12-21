"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { FaDiscord, FaReddit, FaSearch, FaTimes } from "react-icons/fa";
import GameImage from "@/components/GameImage";
import SearchCoverThumb from "@/components/SearchCoverThumb";
import {
  accountColumnClass,
  accountPageClass,
  sectionClass,
} from "@/components/AccountPage";
import { Game } from "@/data/games";
import { safeLog } from "@/lib/security";

const HUB_DISCORD = "https://discord.gg/PR75T8xMWS";
const OPENLIVE_DISCORD = "https://discord.gg/b5agF93KZ6";
/** Always shown first, in its own spot */
const FEATURED_SLUG = "shadowrun";

const PLATFORMS = {
  discord: {
    label: "Discord",
    Icon: FaDiscord,
    color: "bg-[#5865F2] hover:bg-[#4752C4]",
  },
  reddit: {
    label: "Reddit",
    Icon: FaReddit,
    color: "bg-[#FF4500] hover:bg-[#E03D00]",
  },
};

function CommunityLink({
  platform,
  href,
  game,
  withText = false,
}: {
  platform: keyof typeof PLATFORMS;
  href: string;
  game: string;
  withText?: boolean;
}) {
  const { label, Icon, color } = PLATFORMS[platform];
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${game} on ${label}`}
      title={label}
      className={`inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg text-sm font-medium text-white transition-colors ${color} ${withText ? "px-4" : ""}`}
    >
      <Icon size={18} aria-hidden />
      {withText && label}
    </a>
  );
}

/** The title, linking to the game's page when it has one. */
function GameTitle({ game, className }: { game: Game; className: string }) {
  return game.featureEnabled ? (
    <Link href={`/games/${game.slug}`} className={`hover:text-link ${className}`}>
      {game.title}
    </Link>
  ) : (
    <span className={className}>{game.title}</span>
  );
}

export default function Contact() {
  const [searchQuery, setSearchQuery] = useState("");
  const [games, setGames] = useState<Game[]>([]);
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");

  const fetchGames = useCallback(async () => {
    setState("loading");
    try {
      const response = await fetch("/api/games");
      if (!response.ok) throw new Error(`Status ${response.status}`);
      setGames(await response.json());
      setState("ready");
    } catch (error) {
      safeLog.error("Error fetching games:", error);
      setState("error");
    }
  }, []);

  useEffect(() => {
    fetchGames();
  }, [fetchGames]);

  const query = searchQuery.trim().toLowerCase();
  const matches = games
    .filter((game) => game.discordLink || game.redditLink)
    .filter((game) => game.title.toLowerCase().includes(query))
    .sort((a, b) => a.title.localeCompare(b.title));
  const featured = matches.find((game) => game.slug === FEATURED_SLUG);
  const others = matches.filter((game) => game.slug !== FEATURED_SLUG);

  return (
    <div className={accountPageClass}>
      <div className={accountColumnClass}>
        <h1 className="text-2xl md:text-3xl font-bold text-[rgb(var(--text-primary))] mb-1">
          Communities
        </h1>
        <p className="mb-4 text-sm text-[rgb(var(--text-secondary))]">
          Need help with GFWL?{" "}
          <a
            href={HUB_DISCORD}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-link underline underline-offset-2 hover:text-link-hover"
          >
            Join our Discord
          </a>
          . Following OpenLIVE?{" "}
          <a
            href={OPENLIVE_DISCORD}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-link underline underline-offset-2 hover:text-link-hover"
          >
            Join the OpenLIVE Discord
          </a>
          .
        </p>

        {state === "loading" ? (
          <div aria-busy="true" aria-label="Loading communities" className="space-y-2">
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl bg-[rgb(var(--bg-card))]"
              />
            ))}
          </div>
        ) : state === "error" ? (
          <div role="alert" className={`${sectionClass} text-center`}>
            <p className="mb-3 text-[rgb(var(--text-secondary))]">
              The communities couldn&apos;t be loaded.
            </p>
            <button
              type="button"
              onClick={fetchGames}
              className="h-11 rounded-lg bg-olive px-5 text-white hover:bg-olive-hover"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="relative mb-4">
              <FaSearch
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[rgb(var(--text-muted))]"
                aria-hidden
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search games..."
                aria-label="Search game communities"
                className="h-11 w-full rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] pl-10 pr-11 text-[rgb(var(--text-primary))] focus:border-link focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-[rgb(var(--text-muted))] hover:text-[rgb(var(--text-primary))]"
                >
                  <FaTimes />
                </button>
              )}
            </div>

            {featured && (
              <article className="mb-4 flex gap-4 rounded-xl border border-link/60 bg-[rgb(var(--bg-card))] p-4">
                <div className="relative aspect-[3/4] w-24 shrink-0 self-start overflow-hidden rounded-lg bg-[rgb(var(--bg-card-alt))] sm:w-32">
                  <GameImage
                    src={featured.imageUrl}
                    alt={`${featured.title} cover art`}
                    fill
                    priority
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold text-[rgb(var(--text-primary))]">
                    <GameTitle game={featured} className="" />
                    <span className="rounded-md bg-olive px-2 py-0.5 text-xs font-medium text-white">
                      Featured
                    </span>
                  </h2>
                  {featured.description && (
                    <p className="mt-2 text-sm text-[rgb(var(--text-secondary))]">
                      {featured.description}
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap gap-2 pt-3">
                    {featured.discordLink && (
                      <CommunityLink
                        platform="discord"
                        href={featured.discordLink}
                        game={featured.title}
                        withText
                      />
                    )}
                    {featured.redditLink && (
                      <CommunityLink
                        platform="reddit"
                        href={featured.redditLink}
                        game={featured.title}
                        withText
                      />
                    )}
                  </div>
                </div>
              </article>
            )}

            {others.length > 0 && (
              <ul className="divide-y divide-[rgb(var(--border-color))] rounded-xl border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))]">
                {others.map((game) => (
                  <li key={game.slug} className="flex items-center gap-3 px-3 py-2">
                    <SearchCoverThumb src={game.imageUrl} />
                    <GameTitle
                      game={game}
                      className="min-w-0 flex-1 font-semibold leading-snug text-[rgb(var(--text-primary))]"
                    />
                    {/* Empty slots keep each platform in its own column */}
                    <div className="flex shrink-0 gap-2">
                      {game.discordLink ? (
                        <CommunityLink
                          platform="discord"
                          href={game.discordLink}
                          game={game.title}
                        />
                      ) : (
                        <span className="w-11" aria-hidden />
                      )}
                      {game.redditLink ? (
                        <CommunityLink
                          platform="reddit"
                          href={game.redditLink}
                          game={game.title}
                        />
                      ) : (
                        <span className="w-11" aria-hidden />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {matches.length === 0 && (
              <p className={`${sectionClass} text-center text-[rgb(var(--text-secondary))]`}>
                {query
                  ? "No game communities match your search."
                  : "No game communities listed yet."}
              </p>
            )}

            <p className="mt-4 text-sm text-[rgb(var(--text-secondary))]">
              Missing one? Submit it as a correction from the game&apos;s page.{" "}
              <Link
                href="/supported-games"
                className="text-link underline underline-offset-2 hover:text-link-hover"
              >
                Browse games
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
