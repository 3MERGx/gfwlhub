"use client";

import { useState } from "react";
import type { TranslationDraft } from "@/lib/translation-shared";

type Entry = { field: string; text: string; from?: string };

/** The "check your translation" step between pressing submit and sending. */
export function useTranslation(csrfToken: string) {
  const [drafts, setDrafts] = useState<TranslationDraft[] | null>(null);
  const [draftsFor, setDraftsFor] = useState("");

  const request = async (items: Entry[]): Promise<TranslationDraft[]> => {
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ items }),
      });
      if (response.ok) return (await response.json()).results;
    } catch {
      // Falls through: a translation problem must not block the submission.
    }
    return items.map(({ field, text }) => ({
      field,
      original: text,
      language: "",
      english: text,
      status: "unavailable",
    }));
  };

  /**
   * Returns the drafts to submit with, or null when the user needs to check a
   * translation first and press submit again.
   */
  const prepare = async (items: Entry[]): Promise<TranslationDraft[] | null> => {
    if (items.length === 0) return [];
    const key = JSON.stringify(items);
    if (drafts && draftsFor === key) return drafts;
    const results = await request(items);
    if (!results.some((draft) => draft.status === "translated")) return results;
    setDrafts(results);
    setDraftsFor(key);
    return null;
  };

  const update = (index: number, change: Partial<TranslationDraft>) =>
    setDrafts((all) => all && all.map((d, i) => (i === index ? { ...d, ...change } : d)));

  const changeLanguage = async (index: number, from: string) => {
    const draft = drafts?.[index];
    if (!draft) return;
    update(index, { language: from });
    if (from === "en") {
      update(index, { english: draft.original });
      return;
    }
    const [result] = await request([{ field: draft.field, text: draft.original, from }]);
    if (result && result.status !== "unavailable") update(index, { english: result.english });
  };

  return { drafts, prepare, update, changeLanguage, reset: () => setDrafts(null) };
}
