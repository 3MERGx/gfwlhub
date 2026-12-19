"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { safeLog } from "@/lib/security";
import { useToast } from "@/components/ui/toast-context";
import { useCSRF } from "@/hooks/useCSRF";
import { usePusherChannel } from "@/hooks/usePusherChannel";
import { PUSHER_EVENTS } from "@/lib/pusher-client";
import Link from "next/link";
import {
  FaSearch,
  FaChevronLeft,
  FaChevronRight,
  FaPen,
  FaPlus,
} from "react-icons/fa";
import DashboardLayout from "@/components/DashboardLayout";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardEmptyState from "@/components/dashboard/DashboardEmptyState";
import QueueCounts from "@/components/dashboard/QueueCounts";
import VisibilitySwitch from "@/components/dashboard/VisibilitySwitch";
import AddGameDetailsModal from "@/components/AddGameDetailsModal";
import { useEntrance } from "@/hooks/useEntrance";
import { DashboardPageSkeleton } from "@/components/dashboard/DashboardSkeletons";
import { useListMotion } from "@/hooks/useListMotion";
import { missingRecommended, missingRequired } from "@/lib/game-completeness";
import type { Game as FullGame } from "@/data/games";

interface Game {
  slug: string;
  title: string;
  status: "supported" | "testing" | "unsupported";
  activationType: string;
  featureEnabled: boolean;
  submissionCount?: number;
  description?: string;
  releaseDate?: string;
  developer?: string;
  publisher?: string;
  genres?: string[];
  platforms?: string[];
  imageUrl?: string;
}

type Filter = "all" | "enabled" | "disabled" | "missing" | "submissions";

const FILTERS: Record<Filter, (game: Game) => boolean> = {
  all: () => true,
  enabled: (game) => game.featureEnabled,
  disabled: (game) => !game.featureEnabled,
  missing: (game) =>
    missingRequired(game).length + missingRecommended(game).length > 0,
  submissions: (game) => (game.submissionCount ?? 0) > 0,
};

const NEW_GAME: FullGame = {
  id: "",
  slug: "",
  title: "",
  activationType: "Legacy (5x5)",
  status: "testing",
  description: "",
  releaseDate: "",
  developer: "",
  publisher: "",
  genres: [],
  platforms: [],
};

const GAMES_PER_PAGE = 15;
const PAGE_BUTTON =
  "h-11 min-w-[2.75rem] rounded-lg border border-[rgb(var(--border-color))] text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

function GamesManagementPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { showToast } = useToast();
  const { csrfToken } = useCSRF();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const entrance = useEntrance(loading || status === "loading");
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [updating, setUpdating] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [form, setForm] = useState<{
    mode: "edit" | "add";
    game: FullGame;
  } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const isAdmin = session?.user?.role === "admin";

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/signin");
    } else if (status === "authenticated" && session?.user?.role !== "admin") {
      router.push("/dashboard");
    }
  }, [status, session, router]);

  const fetchGames = useCallback(async () => {
    try {
      const response = await fetch(`/api/games/manage?_t=${Date.now()}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "The server couldn't send the list.");
      }
      setGames(await response.json());
      setLoadError("");
    } catch (error) {
      safeLog.error("Error fetching games:", error);
      setLoadError(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) fetchGames();
  }, [isAdmin, fetchGames]);

  // One reload for a burst of changes, so quick work doesn't hit the rate limit.
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshSoon = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(fetchGames, 800);
  }, [fetchGames]);

  usePusherChannel(PUSHER_EVENTS.GAMES_UPDATED, refreshSoon);

  useEffect(() => {
    if (!isAdmin) return;
    window.addEventListener("focus", refreshSoon);
    return () => window.removeEventListener("focus", refreshSoon);
  }, [isAdmin, refreshSoon]);

  useEffect(
    () => () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    },
    []
  );

  const setVisibility = async (game: Game, featureEnabled: boolean) => {
    const { slug, title } = game;
    setUpdating((current) => new Set(current).add(slug));
    try {
      if (!csrfToken) {
        throw new Error("Security token not ready. Please try again.");
      }
      const response = await fetch(
        `/api/games/${encodeURIComponent(slug)}/toggle-feature`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken,
          },
          body: JSON.stringify({ featureEnabled }),
        }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Failed to update game");
      }
      setGames((current) =>
        current.map((g) => (g.slug === slug ? { ...g, featureEnabled } : g))
      );
      showToast(
        featureEnabled ? `${title} is public` : `${title} is hidden`,
        featureEnabled ? 3000 : 8000,
        "success",
        featureEnabled
          ? undefined
          : { label: "Undo", onClick: () => setVisibility(game, true) }
      );
    } catch (error) {
      safeLog.error("Error updating game:", error);
      showToast(
        error instanceof Error ? error.message : "Failed to update game",
        5000,
        "error"
      );
    } finally {
      setUpdating((current) => {
        const next = new Set(current);
        next.delete(slug);
        return next;
      });
    }
  };

  const changeVisibility = (game: Game, next: boolean) => {
    const missing = next ? missingRequired(game) : [];
    if (missing.length > 0) {
      showToast(
        `Add the ${missing.join(", ")} before making ${game.title} public.`,
        5000,
        "error"
      );
      return;
    }
    setVisibility(game, next);
  };

  // The list only carries a few fields, so the form loads the whole game.
  const openEditor = async (slug: string) => {
    if (opening) return;
    setOpening(slug);
    try {
      const response = await fetch(
        `/api/admin/games/${encodeURIComponent(slug)}`,
        { cache: "no-store" }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Couldn't open this game");
      }
      setForm({ mode: "edit", game: data as FullGame });
    } catch (error) {
      safeLog.error("Error opening game:", error);
      showToast(
        error instanceof Error ? error.message : "Couldn't open this game",
        5000,
        "error"
      );
    } finally {
      setOpening(null);
    }
  };

  const query = searchQuery.trim().toLowerCase();
  const filteredGames = games.filter(
    (game) =>
      FILTERS[filter](game) &&
      (game.title.toLowerCase().includes(query) ||
        game.slug.toLowerCase().includes(query))
  );

  // Pagination. The page is capped, so a list that shrinks never shows blank.
  const totalPages = Math.max(
    1,
    Math.ceil(filteredGames.length / GAMES_PER_PAGE)
  );
  const page = Math.min(currentPage, totalPages);
  const firstIndex = (page - 1) * GAMES_PER_PAGE;
  const currentGames = filteredGames.slice(
    firstIndex,
    firstIndex + GAMES_PER_PAGE
  );
  const listRef = useListMotion(page);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filter]);

  if (loading || status === "loading") {
    return (
      <DashboardPageSkeleton
        title="Games Management"
        subtitle="Add, edit and publish games"
        counts={[
          "Total",
          "Enabled",
          "Disabled",
          "Missing info",
          "With submissions",
        ]}
      />
    );
  }

  const count = (
    label: string,
    key: Filter,
    tone?: "success" | "danger" | "warning"
  ) => ({
    label,
    tone,
    value: games.filter(FILTERS[key]).length,
    active: filter === key,
    onSelect: () => setFilter(filter === key ? "all" : key),
  });

  const filtering = Boolean(query) || filter !== "all";
  const firstPageNumber = Math.max(1, Math.min(page - 3, totalPages - 6));
  const pageNumbers = Array.from(
    { length: Math.min(7, totalPages) },
    (_, i) => firstPageNumber + i
  );

  return (
    <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
      <div className="max-w-7xl mx-auto">
        <DashboardPageHeader
          title="Games Management"
          subtitle="Add, edit and publish games"
        />

        <div className="dashboard-surface p-3 sm:p-4 mb-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[rgb(var(--text-muted))]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search games..."
              aria-label="Search games"
              className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg border border-[rgb(var(--border-color))] focus:border-[rgb(var(--color-primary))] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setForm({ mode: "add", game: NEW_GAME })}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-olive px-4 text-sm font-medium text-white hover:bg-olive-hover"
          >
            <FaPlus aria-hidden />
            Add game
          </button>
        </div>

        <QueueCounts
          items={[
            count("Total", "all"),
            count("Enabled", "enabled", "success"),
            count("Disabled", "disabled", "danger"),
            count("Missing info", "missing", "warning"),
            count("With submissions", "submissions", "warning"),
          ]}
        />

        {loadError && games.length > 0 && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[rgba(var(--color-danger),0.4)] bg-[rgba(var(--color-danger),0.1)] p-3"
          >
            <p className="text-sm text-[rgb(var(--text-primary))]">
              Couldn&apos;t refresh, so this may be out of date. {loadError}
            </p>
            <button
              type="button"
              onClick={fetchGames}
              className="min-h-[44px] rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] px-4 text-sm font-medium text-[rgb(var(--text-primary))]"
            >
              Try again
            </button>
          </div>
        )}

        {/* Games List */}
        {loadError && games.length === 0 ? (
          <DashboardEmptyState
            title="Couldn't load the games"
            description={loadError}
            onClearFilters={fetchGames}
            clearLabel="Try again"
          />
        ) : filteredGames.length === 0 ? (
          <DashboardEmptyState
            title={
              filtering ? "No games match the current filters." : "No games found"
            }
            onClearFilters={
              filtering
                ? () => {
                    setSearchQuery("");
                    setFilter("all");
                  }
                : undefined
            }
          />
        ) : (
          <>
            <div ref={listRef} className={`dashboard-inbox ${entrance}`}>
              {currentGames.map((game) => {
                const required = missingRequired(game);
                const recommended = missingRecommended(game);
                return (
                  <div
                    key={game.slug}
                    data-flip={game.slug}
                    className="dashboard-inbox-row flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {game.featureEnabled ? (
                          <Link
                            href={`/games/${game.slug}`}
                            className="min-w-0 font-medium text-[rgb(var(--text-primary))] hover:text-link break-words"
                          >
                            {game.title}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditor(game.slug)}
                            className="min-w-0 font-medium text-[rgb(var(--text-primary))] hover:text-link break-words text-left"
                          >
                            {game.title}
                          </button>
                        )}
                        {(game.submissionCount ?? 0) > 0 && (
                          <Link
                            href={`/dashboard/game-submissions?game=${game.slug}`}
                            className="status-pill status-pill-pending hover:border-[rgb(var(--color-primary))]"
                          >
                            {game.submissionCount} submission
                            {game.submissionCount !== 1 ? "s" : ""}
                          </Link>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[rgb(var(--text-muted))]">
                        {game.activationType} · Support: {game.status}
                      </p>
                      {required.length > 0 ? (
                        <p className="mt-1 text-xs text-warning">
                          Needs {required.join(", ")}
                        </p>
                      ) : recommended.length > 0 ? (
                        <p className="mt-1 text-xs text-[rgb(var(--text-muted))]">
                          Missing {recommended.join(", ")}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-shrink-0 items-center justify-between sm:justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => openEditor(game.slug)}
                        // Not `disabled`, which would drop focus and leave the
                        // form nowhere to return it to.
                        aria-busy={opening === game.slug}
                        aria-label={`Edit ${game.title}`}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[rgb(var(--border-color))] px-3 text-sm text-[rgb(var(--text-secondary))] hover:border-[rgb(var(--color-primary))] hover:text-[rgb(var(--text-primary))] aria-busy:opacity-60"
                      >
                        <FaPen size={11} aria-hidden />
                        {opening === game.slug ? "Opening..." : "Edit"}
                      </button>
                      <VisibilitySwitch
                        name={game.title}
                        on={game.featureEnabled}
                        busy={updating.has(game.slug)}
                        onChange={(next) => changeVisibility(game, next)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-sm text-[rgb(var(--text-secondary))]">
                Showing {firstIndex + 1} to{" "}
                {Math.min(firstIndex + GAMES_PER_PAGE, filteredGames.length)} of{" "}
                {filteredGames.length} games
              </div>
              {totalPages > 1 && (
                <nav className="flex items-center gap-1" aria-label="Pages">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(page - 1)}
                    disabled={page === 1}
                    className={`${PAGE_BUTTON} flex items-center justify-center bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))]`}
                    aria-label="Previous page"
                  >
                    <FaChevronLeft />
                  </button>
                  <span className="sm:hidden px-3 text-sm text-[rgb(var(--text-secondary))]">
                    Page {page} of {totalPages}
                  </span>
                  <div className="hidden sm:flex gap-1">
                    {pageNumbers.map((number) => (
                      <button
                        key={number}
                        type="button"
                        onClick={() => setCurrentPage(number)}
                        aria-current={page === number ? "page" : undefined}
                        className={`${PAGE_BUTTON} ${
                          page === number
                            ? "bg-olive text-white"
                            : "bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-secondary))]"
                        }`}
                      >
                        {number}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(page + 1)}
                    disabled={page === totalPages}
                    className={`${PAGE_BUTTON} flex items-center justify-center bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))]`}
                    aria-label="Next page"
                  >
                    <FaChevronRight />
                  </button>
                </nav>
              )}
            </div>
          </>
        )}

        <p className="mt-6 text-sm text-[rgb(var(--text-muted))]">
          Public games are listed for everyone. Hidden games show a prompt for
          community details instead. Press and hold a switch to hide a game.
        </p>
      </div>

      {form && session && (
        <AddGameDetailsModal
          key={form.game.slug || "new"}
          mode={form.mode}
          game={form.game}
          onClose={() => setForm(null)}
          onSubmit={fetchGames}
          userId={session.user.id || ""}
          userName={session.user.name || "Anonymous"}
        />
      )}
    </div>
  );
}

export default function GamesManagementPageWrapper() {
  return (
    <DashboardLayout requireRole="admin">
      <GamesManagementPage />
    </DashboardLayout>
  );
}
