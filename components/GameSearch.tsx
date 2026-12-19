"use client";

import {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { FaSearch } from "react-icons/fa";
import { Game } from "@/data/games";
import { useDebounce } from "@/hooks/useDebounce";
import { usePusherChannel } from "@/hooks/usePusherChannel";
import { PUSHER_EVENTS } from "@/lib/pusher-client";
import { ActivationBadge, StatusBadge } from "@/components/GameBadges";
import SearchCoverThumb from "@/components/SearchCoverThumb";
import { safeLog } from "@/lib/security";

const MAX_RESULTS = 8;

interface GameSearchProps {
  variant: "header" | "hero";
  id: string;
  className?: string;
  /** Stretch results to the input width (mobile menu). Desktop header keeps a wider panel. */
  fullWidth?: boolean;
  onNavigate?: () => void;
  onDisabledGame?: (game: Game) => void;
}

export default function GameSearch({
  variant,
  id,
  className = "",
  fullWidth = false,
  onNavigate,
  onDisabledGame,
}: GameSearchProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [games, setGames] = useState<Game[]>([]);
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const debouncedQuery = useDebounce(query, 200);
  const fetchGeneration = useRef(0);

  const refetchGames = useCallback(async () => {
    const generation = ++fetchGeneration.current;
    try {
      const response = await fetch(`/api/games?_t=${Date.now()}`, {
        cache: "no-store",
      });
      if (!response.ok || generation !== fetchGeneration.current) return;
      const data = await response.json();
      setGames(Array.isArray(data) ? data : []);
    } catch (error) {
      if (generation === fetchGeneration.current) {
        safeLog.error("Error fetching games for search:", error);
      }
    }
  }, []);

  useEffect(() => {
    void refetchGames();
  }, [refetchGames]);

  usePusherChannel(PUSHER_EVENTS.GAMES_UPDATED, () => {
    void refetchGames();
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const matches = useMemo(() => {
    const trimmed = debouncedQuery.trim().toLowerCase();
    if (!trimmed) return [];
    return games
      .filter((game) => game.title.toLowerCase().includes(trimmed))
      .slice(0, MAX_RESULTS);
  }, [games, debouncedQuery]);

  useEffect(() => {
    setHighlightIndex(0);
    setOpen(debouncedQuery.trim().length > 0 && matches.length > 0);
  }, [debouncedQuery, matches.length]);

  const goToCatalog = (value: string) => {
    const trimmed = value.trim();
    onNavigate?.();
    setOpen(false);
    if (expands) setQuery("");
    inputRef.current?.blur();
    router.push(
      trimmed
        ? `/supported-games?q=${encodeURIComponent(trimmed)}`
        : "/supported-games"
    );
  };

  const selectGame = (game: Game) => {
    setOpen(false);
    setQuery(expands ? "" : game.title);
    inputRef.current?.blur();
    onNavigate?.();
    if (game.featureEnabled) {
      router.push(`/games/${game.slug}`);
      return;
    }
    if (onDisabledGame) {
      onDisabledGame(game);
      return;
    }
    router.push(`/supported-games?q=${encodeURIComponent(game.title)}`);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (open && matches[highlightIndex]) {
      selectGame(matches[highlightIndex]);
      return;
    }
    goToCatalog(query);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open && matches.length > 0) setOpen(true);
      setHighlightIndex((index) =>
        matches.length === 0 ? 0 : (index + 1) % matches.length
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightIndex((index) =>
        matches.length === 0
          ? 0
          : (index - 1 + matches.length) % matches.length
      );
    } else if (event.key === "Escape") {
      if (!open && expands) inputRef.current?.blur();
      setOpen(false);
    }
  };

  const isHeader = variant === "header";
  const listId = `${id}-results`;
  // The desktop header search is only an icon until it is clicked or focused.
  // It opens over its neighbours, so the navigation doesn't shift.
  const expands = isHeader && !fullWidth;

  return (
    <div
      ref={containerRef}
      className={`relative min-w-0 ${expands ? "h-9 w-9" : ""} ${className}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div
        className={
          expands
            ? `absolute right-0 top-0 transition-[width] duration-200 ease-out motion-reduce:transition-none ${open && matches.length > 0 ? "w-72" : "w-9 focus-within:w-72"}`
            : "contents"
        }
      >
      <form onSubmit={handleSubmit} role="search">
        <label htmlFor={id} className="sr-only">
          Search games
        </label>
        <FaSearch
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${
            isHeader
              ? `text-nav-fg ${expands ? "left-[11px]" : "left-3"}`
              : "left-3 text-[rgb(var(--text-muted))]"
          }`}
          size={isHeader ? 14 : 18}
          aria-hidden
        />
        <input
          ref={inputRef}
          id={id}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(e.target.value.trim().length > 0);
          }}
          onFocus={() => {
            void refetchGames();
            if (matches.length > 0) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          title={expands ? "Search games" : undefined}
          placeholder={isHeader ? "Search games..." : "Search for your game..."}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && matches[highlightIndex]
              ? `${id}-option-${highlightIndex}`
              : undefined
          }
          className={
            expands
              ? "h-9 w-full cursor-pointer rounded-md border border-transparent bg-transparent py-1.5 pl-9 pr-0 text-sm text-transparent placeholder:text-transparent [color-scheme:dark] hover:bg-nav-fg/10 focus:cursor-text focus:border-nav-fg/40 focus:bg-nav focus:pr-3 focus:text-nav-fg focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-nav-fg focus:placeholder:text-nav-fg/80 not-focus:[&::-webkit-search-cancel-button]:hidden"
              : isHeader
                ? "h-9 w-full max-w-full rounded-md border border-nav-fg/40 bg-nav-fg/10 py-1.5 pl-9 pr-3 text-base text-nav-fg placeholder:text-nav-fg/80 [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-nav-fg"
                : "w-full rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-primary))] py-3.5 pl-12 pr-4 text-[rgb(var(--text-primary))] placeholder:text-[rgb(var(--text-muted))] shadow-sm focus:outline-none focus:ring-2 focus:ring-olive"
          }
        />
      </form>

      {open && matches.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          onMouseDown={(event) => event.preventDefault()}
          className={`absolute z-[60] mt-1 max-h-80 overflow-x-hidden overflow-y-auto rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] py-1 shadow-xl ${
            expands ? "left-0 right-0" : "left-0 right-0 w-full min-w-0 max-w-full text-left"
          }`}
        >
          {matches.map((game, index) => {
            const highlighted = index === highlightIndex;
            return (
              <li key={game.slug} role="presentation">
                <button
                  type="button"
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={highlighted}
                  className={`flex w-full min-w-0 max-w-full items-center gap-2.5 overflow-hidden px-3 py-2 text-left ${
                    highlighted
                      ? "bg-olive/15"
                      : "hover:bg-[rgb(var(--bg-card-alt))]"
                  }`}
                  onMouseEnter={() => setHighlightIndex(index)}
                  onClick={() => selectGame(game)}
                >
                  <SearchCoverThumb src={game.imageUrl} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-sm font-medium text-[rgb(var(--text-primary))] line-clamp-1">
                      {game.title}
                      {!game.featureEnabled && (
                        <span className="ml-2 text-xs font-normal text-amber-600 dark:text-amber-400">
                          Help Needed
                        </span>
                      )}
                    </span>
                    <span className="flex flex-wrap gap-1">
                      <ActivationBadge type={game.activationType} />
                      <StatusBadge status={game.status} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      </div>
    </div>
  );
}
