"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FaBroadcastTower, FaChevronDown, FaSearch } from "react-icons/fa";
import DashboardLayout from "@/components/DashboardLayout";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import DashboardEmptyState from "@/components/dashboard/DashboardEmptyState";
import { OPENLIVE_DOT } from "@/components/openlive/OpenLiveBoard";
import { useEntrance } from "@/hooks/useEntrance";
import {
  DashboardInboxSkeleton,
} from "@/components/dashboard/DashboardSkeletons";
import { useToast } from "@/components/ui/toast-context";
import { useCSRF } from "@/hooks/useCSRF";
import { usePusherChannel } from "@/hooks/usePusherChannel";
import { PUSHER_EVENTS } from "@/lib/pusher-client";
import { safeLog } from "@/lib/security";
import {
  OPENLIVE_FEATURES,
  OPENLIVE_FEATURE_STATUSES,
  OPENLIVE_NOTE_MAX,
  OPENLIVE_OVERALL_STATUSES,
  OPENLIVE_STATUS_LABELS,
  emptyOpenLiveFeatures,
  type OpenLiveEntry,
  type OpenLiveFeature,
  type OpenLiveFeatureStatus,
  type OpenLiveOverall,
} from "@/lib/openlive-shared";

interface GameRow {
  slug: string;
  title: string;
  featureEnabled?: boolean;
}

interface Draft {
  overall: OpenLiveOverall | "none";
  features: Record<OpenLiveFeature, OpenLiveFeatureStatus>;
  note: string;
}

type Filter = "all" | "listed" | "unlisted";

// `short` is for phones, where the filter shares a line with the search box
const FILTERS: { value: Filter; label: string; short: string }[] = [
  { value: "all", label: "All games", short: "All" },
  { value: "listed", label: "On the board", short: "On board" },
  { value: "unlisted", label: "Not on the board", short: "Off board" },
];

const FIELD =
  "w-full min-h-[44px] rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] px-3 py-2 text-sm text-[rgb(var(--text-primary))] focus:border-[rgb(var(--color-primary))] focus:outline-none";

const toDraft = (entry?: OpenLiveEntry): Draft => ({
  overall: entry?.overall ?? "none",
  features: entry ? { ...entry.features } : emptyOpenLiveFeatures(),
  note: entry?.note ?? "",
});

function OpenLiveManagePage() {
  const { csrfToken } = useCSRF();
  const { showToast } = useToast();
  const [games, setGames] = useState<GameRow[]>([]);
  const [entries, setEntries] = useState<Record<string, OpenLiveEntry>>({});
  // Edits not saved yet, kept while you move between games
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const entrance = useEntrance(state === "loading");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(async () => {
    try {
      const [gamesResponse, entriesResponse] = await Promise.all([
        fetch("/api/games", { cache: "no-store" }),
        fetch("/api/openlive", { cache: "no-store" }),
      ]);
      if (!gamesResponse.ok || !entriesResponse.ok) {
        throw new Error("Request failed");
      }
      const list: GameRow[] = await gamesResponse.json();
      const data: { entries: OpenLiveEntry[] } = await entriesResponse.json();
      setGames([...list].sort((a, b) => a.title.localeCompare(b.title)));
      setEntries(
        Object.fromEntries(data.entries.map((entry) => [entry.slug, entry]))
      );
      setState("ready");
    } catch (error) {
      safeLog.error("Error loading OpenLIVE status:", error);
      setState((current) => (current === "ready" ? current : "error"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  usePusherChannel(PUSHER_EVENTS.GAME_UPDATED, load);

  const discard = (slug: string) =>
    setDrafts((current) => {
      const next = { ...current };
      delete next[slug];
      return next;
    });

  const save = async (game: GameRow) => {
    const draft = drafts[game.slug];
    if (!draft) return;
    setSaving(game.slug);
    try {
      const response = await fetch(`/api/openlive/${game.slug}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken || "",
        },
        body: JSON.stringify(draft),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save");
      }
      setEntries((current) => {
        const next = { ...current };
        if (data.entry) next[game.slug] = data.entry;
        else delete next[game.slug];
        return next;
      });
      discard(game.slug);
      showToast(`Saved ${game.title}`, 3000, "success");
    } catch (error) {
      safeLog.error("Error saving OpenLIVE status:", error);
      showToast(
        error instanceof Error ? error.message : "Failed to save",
        5000,
        "error"
      );
    } finally {
      setSaving(null);
    }
  };

  const listedCount = games.filter((game) => entries[game.slug]).length;
  const filterCounts: Record<Filter, number> = {
    all: games.length,
    listed: listedCount,
    unlisted: games.length - listedCount,
  };
  const shown = games.filter((game) => {
    const matches = game.title.toLowerCase().includes(query.trim().toLowerCase());
    if (!matches) return false;
    if (filter === "listed") return !!entries[game.slug];
    if (filter === "unlisted") return !entries[game.slug];
    return true;
  });

  return (
    <div className="container mx-auto px-3 py-4 sm:px-4 sm:py-6 md:py-8">
      <div className="mx-auto max-w-4xl">
        <DashboardPageHeader
          title="OpenLIVE status"
          subtitle="Say what works in OpenLIVE, game by game. Saved changes show on the game's public page."
        />

        {state === "loading" && (
          <>
            <div className="mb-4 h-11 animate-pulse rounded-lg bg-[rgb(var(--bg-card))]" aria-hidden />
            <DashboardInboxSkeleton />
          </>
        )}

        {state === "error" && (
          <DashboardEmptyState
            title="Couldn't load the games."
            icon={<FaBroadcastTower size={40} className="mx-auto" />}
            onClearFilters={() => {
              setState("loading");
              load();
            }}
            clearLabel="Try again"
          />
        )}

        {state === "ready" && (
          <>
            <div className="mb-4 flex gap-2 sm:mb-3">
              <div className="relative min-w-0 flex-1">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[rgb(var(--text-muted))]" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search games..."
                  aria-label="Search games"
                  className={`${FIELD} pl-10`}
                />
              </div>
              <div className="shrink-0 sm:hidden">
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value as Filter)}
                  aria-label="Filter games"
                  className={FIELD}
                >
                  {FILTERS.map(({ value, short }) => (
                    <option key={value} value={value}>
                      {short} ({filterCounts[value]})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mb-4 hidden flex-wrap items-center gap-2 sm:flex">
              {FILTERS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    filter === value
                      ? "border-[rgba(var(--color-primary),0.5)] bg-[rgba(var(--color-primary),0.12)] text-[rgb(var(--text-primary))]"
                      : "border-[rgb(var(--border-color))] text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]"
                  }`}
                >
                  {label}
                </button>
              ))}
              <span className="ml-auto text-sm text-[rgb(var(--text-muted))]">
                {listedCount} of {games.length} on the board
              </span>
            </div>

            {shown.length === 0 ? (
              <DashboardEmptyState
                title="No games match."
                icon={<FaSearch size={32} className="mx-auto" />}
                onClearFilters={() => {
                  setQuery("");
                  setFilter("all");
                }}
              />
            ) : (
              <ul className={`divide-y divide-[rgb(var(--border-color))] overflow-hidden rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] ${entrance}`}>
                {shown.map((game) => {
                  const entry = entries[game.slug];
                  const draft = drafts[game.slug] ?? toDraft(entry);
                  const dirty = !!drafts[game.slug];
                  const open = openSlug === game.slug;
                  const panelId = `openlive-${game.slug}`;
                  const change = (patch: Partial<Draft>) =>
                    setDrafts((current) => ({
                      ...current,
                      [game.slug]: { ...draft, ...patch },
                    }));

                  return (
                    <li key={game.slug}>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpenSlug(open ? null : game.slug)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[rgb(var(--bg-card-alt))]"
                      >
                        <span className="min-w-0 flex-1 truncate font-medium text-[rgb(var(--text-primary))]">
                          {game.title}
                        </span>
                        {dirty && (
                          <span className="text-xs text-[rgb(var(--color-warning))]">
                            Unsaved
                          </span>
                        )}
                        <span className="flex items-center gap-2 whitespace-nowrap text-sm text-[rgb(var(--text-secondary))]">
                          {entry ? (
                            <>
                              <span className={`h-2.5 w-2.5 rounded-full ${OPENLIVE_DOT[entry.overall]}`} aria-hidden />
                              {OPENLIVE_STATUS_LABELS[entry.overall]}
                            </>
                          ) : (
                            <span className="text-[rgb(var(--text-muted))]">Not listed</span>
                          )}
                        </span>
                        <FaChevronDown
                          size={12}
                          aria-hidden
                          className={`text-[rgb(var(--text-muted))] transition-transform ${open ? "rotate-180" : ""}`}
                        />
                      </button>

                      {open && (
                        <form
                          id={panelId}
                          onSubmit={(e) => {
                            e.preventDefault();
                            save(game);
                          }}
                          className="space-y-4 border-t border-[rgb(var(--border-color))] px-4 py-4"
                        >
                          <label className="block text-sm font-medium text-[rgb(var(--text-primary))]">
                            Does OpenLIVE work for this game?
                            <select
                              value={draft.overall}
                              onChange={(e) =>
                                change({ overall: e.target.value as Draft["overall"] })
                              }
                              className={`${FIELD} mt-2 block sm:max-w-xs`}
                            >
                              <option value="none">Not on the board</option>
                              {OPENLIVE_OVERALL_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {OPENLIVE_STATUS_LABELS[s]}
                                </option>
                              ))}
                            </select>
                          </label>

                          {draft.overall === "none" ? (
                            <p className="text-sm text-[rgb(var(--text-muted))]">
                              {entry
                                ? "Saving removes the OpenLIVE section from this game's page."
                                : "This game's page shows nothing about OpenLIVE. Pick a status to add it."}
                            </p>
                          ) : (
                            <>
                              {draft.overall !== "unsupported" && (
                              <fieldset>
                                <legend className="mb-2 text-sm font-medium text-[rgb(var(--text-primary))]">
                                  Features
                                </legend>
                                <div className="grid gap-3 sm:grid-cols-2">
                                  {OPENLIVE_FEATURES.map(({ key, label }) => (
                                    <label key={key} className="block text-sm text-[rgb(var(--text-secondary))]">
                                      {label}
                                      <select
                                        value={draft.features[key]}
                                        onChange={(e) =>
                                          change({
                                            features: {
                                              ...draft.features,
                                              [key]: e.target.value as OpenLiveFeatureStatus,
                                            },
                                          })
                                        }
                                        className={`${FIELD} mt-1`}
                                      >
                                        {OPENLIVE_FEATURE_STATUSES.map((s) => (
                                          <option key={s} value={s}>
                                            {OPENLIVE_STATUS_LABELS[s]}
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                  ))}
                                </div>
                              </fieldset>
                              )}
                              <label className="block text-sm text-[rgb(var(--text-secondary))]">
                                Note shown on the game page (optional)
                                <textarea
                                  value={draft.note}
                                  maxLength={OPENLIVE_NOTE_MAX}
                                  rows={2}
                                  onChange={(e) => change({ note: e.target.value })}
                                  className={`${FIELD} mt-1`}
                                />
                              </label>
                            </>
                          )}

                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="submit"
                              disabled={!dirty || saving === game.slug || !csrfToken}
                              className="min-h-[40px] rounded-lg bg-olive px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-olive-hover disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {saving === game.slug ? "Saving..." : "Save"}
                            </button>
                            {dirty && (
                              <button
                                type="button"
                                onClick={() => discard(game.slug)}
                                className="text-sm text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]"
                              >
                                Discard changes
                              </button>
                            )}
                            <Link
                              href={`/games/${game.slug}`}
                              target="_blank"
                              className="ml-auto text-sm text-link hover:underline"
                              prefetch={false}
                            >
                              View game page
                            </Link>
                          </div>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function OpenLiveManagePageWrapper() {
  return (
    <DashboardLayout requireRole="openlive">
      <OpenLiveManagePage />
    </DashboardLayout>
  );
}
