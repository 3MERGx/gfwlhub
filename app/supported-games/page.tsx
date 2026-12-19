"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Game, type SupportStatus } from "@/data/games";
import { useToast } from "@/components/ui/toast-context";
import { useSession } from "next-auth/react";
import { safeLog } from "@/lib/security";
import {
  FaSearch,
  FaTimes,
  FaChevronLeft,
  FaChevronRight,
  FaSortAlphaDown,
  FaSortAlphaDownAlt,
} from "react-icons/fa";
import DisabledGamePrompt from "@/app/games/[slug]/DisabledGamePrompt";
import AddGameDetailsModal from "@/components/AddGameDetailsModal";
import GameImage from "@/components/GameImage";
import {
  ACTIVATION_FILTERS,
  STATUS_FILTERS,
  STATUS_LABELS,
} from "@/components/GameBadges";
import { GAMES_VIEW_KEY } from "@/components/BackToGames";
import { usePusherChannel } from "@/hooks/usePusherChannel";
import { PUSHER_EVENTS } from "@/lib/pusher-client";
import { useListMotion } from "@/hooks/useListMotion";

const GAMES_PER_PAGE = 12;
const GRID_CLASS =
  "grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4";
// A thin outline and no fill, so the card sits on the page.
const CARD_CLASS =
  "group flex flex-col rounded-xl border border-[rgb(var(--border-color))] p-1.5 transition-colors hover:border-link focus:outline-none focus-visible:border-link focus-visible:ring-2 focus-visible:ring-link/40";
const COVER_CLASS =
  "relative aspect-[3/4] w-full overflow-hidden rounded-md bg-[rgb(var(--bg-card-alt))]";
// Colour only on the dot, so the covers stay the loudest thing on the page.
const STATUS_DOT: Record<SupportStatus, string> = {
  supported: "bg-green-500",
  testing: "bg-amber-400",
  unsupported: "bg-red-500",
};
const PAGER_CLASS =
  "inline-flex items-center gap-1 rounded-md bg-olive px-3 py-2 text-sm text-white hover:bg-olive-hover disabled:cursor-not-allowed disabled:bg-[rgb(var(--bg-card-alt))] disabled:text-[rgb(var(--text-muted))]";

// Kept between visits so coming back from a game shows the list at once, and
// the browser can put the page back where it was scrolled.
let cachedGames: Game[] | null = null;

/** Change the list's view in the address bar without reloading the page. */
function updateView(change: (params: URLSearchParams) => void) {
  const params = new URLSearchParams(window.location.search);
  change(params);
  const query = params.toString();
  window.history.replaceState(
    null,
    "",
    query ? `${window.location.pathname}?${query}` : window.location.pathname
  );
}

function setParam(params: URLSearchParams, key: string, value: string) {
  if (value) params.set(key, value);
  else params.delete(key);
}

function toggleFilter(key: "activation" | "status", value: string) {
  updateView((params) => {
    const current = params.get(key)?.split(",").filter(Boolean) ?? [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    setParam(params, key, next.join(","));
    params.delete("page");
  });
}

function FilterChip({
  active,
  label,
  description,
  onClick,
}: {
  active: boolean;
  label: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={description}
      aria-pressed={active}
      className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-link/40 ${
        active
          ? "border-link bg-olive text-white"
          : "border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] text-[rgb(var(--text-secondary))] hover:border-link hover:text-[rgb(var(--text-primary))]"
      }`}
    >
      {label}
    </button>
  );
}

/** Placeholder cards in the shape of the real page. */
function LoadingGames() {
  const block =
    "animate-pulse motion-reduce:animate-none bg-[rgb(var(--bg-card-alt))]";

  return (
    <div className="container mx-auto px-4 py-6 md:py-8">
      <div className="max-w-6xl mx-auto" role="status">
        <span className="sr-only">Loading games</span>
        <div aria-hidden>
          <div className={`mb-4 h-9 w-56 rounded-md ${block}`} />
          <div className={`mb-3 h-11 rounded-md ${block}`} />
          <div className={`mb-5 h-8 w-2/3 rounded-full ${block}`} />
          <div className={GRID_CLASS}>
            {Array.from({ length: 8 }, (_, i) => (
              <div
                key={i}
                className="rounded-xl border border-[rgb(var(--border-color))] p-1.5"
              >
                <div className={`aspect-[3/4] rounded-md ${block}`} />
                <div className="space-y-2 px-1 pb-1 pt-2.5">
                  <div className={`h-4 w-3/4 rounded ${block}`} />
                  <div className={`h-4 w-1/3 rounded ${block}`} />
                  <div className={`h-3 w-1/2 rounded ${block}`} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SupportedGamesContent() {
  const { showToast } = useToast();
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const [games, setGames] = useState<Game[]>(() => cachedGames ?? []);
  const [loading, setLoading] = useState(() => cachedGames === null);
  const [selectedDisabledGame, setSelectedDisabledGame] = useState<Game | null>(
    null
  );
  const [showAddDetailsModal, setShowAddDetailsModal] = useState(false);
  const [refreshGamesTrigger, setRefreshGamesTrigger] = useState(0);

  // The address bar holds the view, so it survives a visit to a game page and
  // follows searches made from the navbar.
  const activationParam = searchParams.get("activation") ?? "";
  const statusParam = searchParams.get("status") ?? "";
  const sortDescending = searchParams.get("sort") === "desc";
  const requestedPage = Math.max(1, Number(searchParams.get("page")) || 1);
  const urlQuery = searchParams.get("q") ?? "";

  // The field keeps its own value so typing stays smooth, and adopts the
  // address bar's when that changes from somewhere else.
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [seenQuery, setSeenQuery] = useState(urlQuery);
  if (urlQuery !== seenQuery) {
    setSeenQuery(urlQuery);
    setSearchQuery(urlQuery);
  }

  const activationFilters = useMemo(() => {
    const picked = activationParam.split(",");
    return ACTIVATION_FILTERS.map((f) => f.value).filter((v) =>
      picked.includes(v)
    );
  }, [activationParam]);
  const statusFilters = useMemo(() => {
    const picked = statusParam.split(",");
    return STATUS_FILTERS.map((f) => f.value).filter((v) => picked.includes(v));
  }, [statusParam]);

  useEffect(() => {
    sessionStorage.setItem(GAMES_VIEW_KEY, searchParams.toString());
  }, [searchParams]);

  useEffect(() => {
    let isMounted = true;

    async function fetchGames() {
      try {
        const response = await fetch(`/api/games?_t=${Date.now()}`, {
          cache: "no-store",
        });
        if (response.ok && isMounted) {
          const data = await response.json();
          cachedGames = data;
          setGames(data);
        } else if (isMounted) {
          safeLog.error("Failed to fetch games");
          showToast("Failed to load games. Please try again later.");
        }
      } catch (error) {
        if (isMounted) {
          safeLog.error("Error fetching games:", error);
          showToast("Error loading games. Please try again later.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchGames();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshGamesTrigger]);

  usePusherChannel(PUSHER_EVENTS.GAMES_UPDATED, () => {
    setRefreshGamesTrigger((t) => t + 1);
  });
  usePusherChannel(PUSHER_EVENTS.GAME_UPDATED, () => {
    setRefreshGamesTrigger((t) => t + 1);
  });

  useEffect(() => {
    const onFocus = () => setRefreshGamesTrigger((t) => t + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const changeSearch = (value: string) => {
    setSearchQuery(value);
    updateView((params) => {
      setParam(params, "q", value);
      params.delete("page");
    });
  };

  const clearFilters = () => {
    setSearchQuery("");
    updateView((params) => {
      for (const key of ["q", "activation", "status", "page"]) {
        params.delete(key);
      }
    });
  };

  const filteredGames = useMemo(() => {
    const trimmedQuery = searchQuery.trim();
    const query = trimmedQuery.toLowerCase();

    return games.filter((game) => {
      if (
        activationFilters.length > 0 &&
        !activationFilters.includes(game.activationType)
      ) {
        return false;
      }
      if (statusFilters.length > 0 && !statusFilters.includes(game.status)) {
        return false;
      }

      if (!trimmedQuery) return true;

      const title = game.title.toLowerCase();
      const description = game.description?.toLowerCase() || "";
      const titleMatch = title.includes(query);

      let descriptionMatch = false;
      if (query.length >= 3) {
        descriptionMatch = description.includes(query);
      } else if (query.length >= 1) {
        const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const wordBoundaryRegex = new RegExp(`\\b${escapedQuery}\\b`, "i");
        descriptionMatch = wordBoundaryRegex.test(description);
      }

      return titleMatch || descriptionMatch;
    });
  }, [games, searchQuery, activationFilters, statusFilters]);

  const sortedGames = useMemo(() => {
    return [...filteredGames].sort((a, b) => {
      const aValue = a.title.toLowerCase();
      const bValue = b.title.toLowerCase();
      if (aValue < bValue) return sortDescending ? 1 : -1;
      if (aValue > bValue) return sortDescending ? -1 : 1;
      return 0;
    });
  }, [filteredGames, sortDescending]);

  const totalPages = Math.max(
    1,
    Math.ceil(sortedGames.length / GAMES_PER_PAGE)
  );
  const currentPage = Math.min(requestedPage, totalPages);
  const currentGames = sortedGames.slice(
    (currentPage - 1) * GAMES_PER_PAGE,
    currentPage * GAMES_PER_PAGE
  );
  const gridRef = useListMotion(loading ? requestedPage : currentPage);

  const goToPage = (page: number) => {
    const next = Math.min(Math.max(1, page), totalPages);
    updateView((params) =>
      setParam(params, "page", next > 1 ? String(next) : "")
    );
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    activationFilters.length > 0 ||
    statusFilters.length > 0;

  if (loading) return <LoadingGames />;

  return (
    <div className="container mx-auto px-4 py-6 md:py-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 className="text-2xl md:text-3xl font-bold text-[rgb(var(--text-primary))]">
            Games
          </h1>
          <p
            className="text-sm text-[rgb(var(--text-secondary))]"
            aria-live="polite"
          >
            {sortedGames.length === games.length
              ? `${games.length} games`
              : `${sortedGames.length} of ${games.length} games`}
          </p>
        </div>

        <div className="mb-3 flex gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              type="search"
              placeholder="Search games..."
              className="w-full bg-[rgb(var(--bg-card))] text-[rgb(var(--text-primary))] border border-[rgb(var(--border-color))] rounded-md py-2.5 pl-10 pr-10 focus:outline-none focus:border-link focus:ring-2 focus:ring-link/20 [&::-webkit-search-cancel-button]:hidden"
              value={searchQuery}
              onChange={(e) => changeSearch(e.target.value)}
              aria-label="Search games"
            />
            <FaSearch
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[rgb(var(--text-muted))]"
              aria-hidden
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => changeSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[rgb(var(--text-muted))] hover:text-[rgb(var(--text-primary))]"
                aria-label="Clear search"
              >
                <FaTimes />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              updateView((params) => {
                setParam(params, "sort", sortDescending ? "" : "desc");
                params.delete("page");
              })
            }
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] px-3 text-sm text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] focus:outline-none focus:ring-2 focus:ring-link/40"
            title={sortDescending ? "Sort A to Z" : "Sort Z to A"}
          >
            {sortDescending ? (
              <FaSortAlphaDownAlt aria-hidden />
            ) : (
              <FaSortAlphaDown aria-hidden />
            )}
            <span className="sr-only">Sorted </span>
            {sortDescending ? "Z–A" : "A–Z"}
          </button>
        </div>

        <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Activation type"
          >
            {ACTIVATION_FILTERS.map((filter) => (
              <FilterChip
                key={filter.value}
                label={filter.label}
                description={filter.description}
                active={activationFilters.includes(filter.value)}
                onClick={() => toggleFilter("activation", filter.value)}
              />
            ))}
          </div>
          <span
            className="hidden md:block h-5 w-px bg-[rgb(var(--border-color))]"
            aria-hidden
          />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
            {STATUS_FILTERS.map((filter) => (
              <FilterChip
                key={filter.value}
                label={filter.label}
                description={filter.description}
                active={statusFilters.includes(filter.value)}
                onClick={() => toggleFilter("status", filter.value)}
              />
            ))}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm text-link hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        {currentGames.length === 0 ? (
          <div className="py-16 text-center text-[rgb(var(--text-secondary))]">
            <p className="mb-2">No games match your search or filters.</p>
            <p className="mb-4 text-sm">
              Games marked Help Needed still need community details. Try a
              different title, or clear filters to browse everything.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-link font-medium hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div ref={gridRef} className={GRID_CLASS}>
            {currentGames.map((game) => {
              const enabled = !!game.featureEnabled;
              const cardInner = (
                <>
                  <div className={COVER_CLASS}>
                    <GameImage
                      src={game.imageUrl}
                      alt={`${game.title} cover art`}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 px-1 pb-1 pt-2.5">
                    <h2 className="text-sm md:text-base font-semibold text-[rgb(var(--text-primary))] line-clamp-2 min-h-[2lh] group-hover:text-link">
                      {game.title}
                    </h2>
                    <p className="mt-auto flex flex-wrap items-center justify-between gap-x-3 text-xs text-[rgb(var(--text-secondary))]">
                      <span>{game.activationType}</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full ${STATUS_DOT[game.status]}`}
                          aria-hidden
                        />
                        {STATUS_LABELS[game.status]}
                      </span>
                      {!enabled && (
                        <span className="font-medium text-amber-600 dark:text-amber-400">
                          Help Needed
                        </span>
                      )}
                    </p>
                  </div>
                </>
              );

              if (enabled) {
                return (
                  <Link
                    key={game.slug}
                    data-flip={game.slug}
                    href={`/games/${game.slug}`}
                    className={CARD_CLASS}
                  >
                    {cardInner}
                  </Link>
                );
              }

              return (
                <button
                  key={game.slug}
                  data-flip={game.slug}
                  type="button"
                  onClick={() => setSelectedDisabledGame(game)}
                  className={`${CARD_CLASS} text-left`}
                >
                  {cardInner}
                </button>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              className={PAGER_CLASS}
              aria-label="Previous page"
            >
              <FaChevronLeft size={12} />
              Previous
            </button>
            <span className="text-sm text-[rgb(var(--text-secondary))]">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className={PAGER_CLASS}
              aria-label="Next page"
            >
              Next
              <FaChevronRight size={12} />
            </button>
          </div>
        )}

        <p className="mt-8 text-center text-sm text-[rgb(var(--text-muted))]">
          Suggestions for the platform or game pages? Tell us on the{" "}
          <Link
            href="https://discord.gg/PR75T8xMWS"
            target="_blank"
            rel="noopener noreferrer"
            className="text-link hover:text-link-hover underline"
          >
            community Discord
          </Link>
          .
        </p>
      </div>

      {selectedDisabledGame && (
        <DisabledGamePrompt
          gameTitle={selectedDisabledGame.title}
          gameSlug={selectedDisabledGame.slug}
          onClose={() => setSelectedDisabledGame(null)}
          onAddDetails={() => {
            setShowAddDetailsModal(true);
          }}
        />
      )}

      {showAddDetailsModal && selectedDisabledGame && session && (
        <AddGameDetailsModal
          game={selectedDisabledGame}
          onClose={() => {
            setShowAddDetailsModal(false);
            setSelectedDisabledGame(null);
          }}
          onSubmit={() => {
            setShowAddDetailsModal(false);
            setSelectedDisabledGame(null);
            showToast(
              "Game details submitted successfully! They will be reviewed shortly.",
              5000
            );
          }}
          userId={session.user.id || ""}
          userName={session.user.name || "Anonymous"}
        />
      )}
    </div>
  );
}

export default function SupportedGames() {
  return (
    <Suspense fallback={<LoadingGames />}>
      <SupportedGamesContent />
    </Suspense>
  );
}
