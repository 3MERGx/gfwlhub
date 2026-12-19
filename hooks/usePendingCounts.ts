"use client";

import { useEffect, useState } from "react";
import { safeLog } from "@/lib/security";

export type QueueKey = "corrections" | "games" | "faqs";

const listLength = (data: unknown) => (Array.isArray(data) ? data.length : 0);

const QUEUES: Record<
  QueueKey,
  {
    url: string;
    every: number;
    event: string;
    count: (data: unknown) => number;
  }
> = {
  corrections: {
    url: "/api/corrections?status=pending",
    every: 60000,
    event: "correctionsUpdated",
    count: (data) =>
      listLength((data as { corrections?: unknown } | null)?.corrections),
  },
  games: {
    url: "/api/game-submissions?status=pending",
    every: 90000,
    event: "gameSubmissionsUpdated",
    count: listLength,
  },
  faqs: {
    url: "/api/faq-submissions?status=pending",
    every: 60000,
    event: "faqSubmissionsUpdated",
    count: listLength,
  },
};

// Each dashboard page mounts its own layout, so remember the last numbers and
// the badges don't blink out on every navigation.
let lastCounts: Record<QueueKey, number> = {
  corrections: 0,
  games: 0,
  faqs: 0,
};

/** Pending items in each review queue. Only reviewers and admins may ask. */
export function usePendingCounts(enabled: boolean) {
  const [counts, setCounts] = useState(lastCounts);

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    const stops = (Object.keys(QUEUES) as QueueKey[]).map((key) => {
      const { url, every, event, count } = QUEUES[key];
      let debounce: ReturnType<typeof setTimeout> | null = null;

      const load = async () => {
        try {
          const response = await fetch(url);
          if (!response.ok || !active) return;
          const value = count(await response.json());
          if (!active) return;
          lastCounts = { ...lastCounts, [key]: value };
          setCounts(lastCounts);
        } catch (error) {
          if (active) safeLog.error(`Error fetching pending ${key}:`, error);
        }
      };
      const refresh = () => {
        if (debounce) clearTimeout(debounce);
        debounce = setTimeout(load, 500);
      };

      load();
      const interval = setInterval(load, every);
      window.addEventListener(event, refresh);

      return () => {
        clearInterval(interval);
        if (debounce) clearTimeout(debounce);
        window.removeEventListener(event, refresh);
      };
    });

    return () => {
      active = false;
      stops.forEach((stop) => stop());
    };
  }, [enabled]);

  return counts;
}
