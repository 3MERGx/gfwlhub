/**
 * Server-only translation to English with Azure Translator, with usage limits
 * so nobody can run through the free allowance.
 */
import { createHash } from "crypto";
import { getGFWLDatabase } from "@/lib/mongodb";
import { safeLog } from "@/lib/security";
import type { TranslationDraft } from "@/lib/translation-shared";

const LIMITS = {
  perRequest: 2_000,
  perUserPerDay: 5_000,
  sitePerMonth: 1_800_000,
};

const ENDPOINT = "https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=en";

const ENGLISH_WORDS = new Set(
  ("the and with this that you your for from are was be then when not should " +
    "does doesn't it's its have has can cannot will would game file folder " +
    "install run open click download wrong missing added updated correct works " +
    "to of is it on in a an if or").split(" ")
);

/** True when a text is clearly English (or too small to tell), so isn't sent. */
export function skipsTranslation(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return true;
  if (letters.some((letter) => !/\p{Script=Latin}/u.test(letter))) return false;
  const words = text.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  if (words.length < 2) return true;
  if (letters.some((letter) => !/[a-z]/i.test(letter))) return false;
  const english = words.filter((word) => ENGLISH_WORDS.has(word)).length;
  return english / words.length >= 0.3;
}

interface UsageCounter {
  _id: string;
  chars: number;
}

/** Adds to a counter only if it stays within its limit, in one atomic step. */
async function reserve(id: string, chars: number, limit: number): Promise<boolean> {
  if (chars > limit) return false;
  const db = await getGFWLDatabase();
  try {
    await db
      .collection<UsageCounter>("translationUsage")
      .updateOne(
        { _id: id, chars: { $lte: limit - chars } },
        { $inc: { chars } },
        { upsert: true }
      );
    return true;
  } catch (error) {
    // The counter exists but is too full, so the upsert collided with it.
    if ((error as { code?: number }).code === 11000) return false;
    throw error;
  }
}

async function release(id: string, chars: number) {
  const db = await getGFWLDatabase();
  await db
    .collection<UsageCounter>("translationUsage")
    .updateOne({ _id: id }, { $inc: { chars: -chars } });
}

interface CachedTranslation {
  _id: string;
  language: string;
  english: string;
  createdAt: Date;
}

const cacheId = (from: string, text: string) =>
  createHash("sha256").update(`${from}\n${text}`).digest("hex");

interface AzureResult {
  detectedLanguage?: { language: string };
  translations: { text: string }[];
}

async function callAzure(texts: string[], from: string): Promise<AzureResult[] | null> {
  const key = process.env.AZURE_TRANSLATOR_KEY;
  if (!key) return null;
  const region = process.env.AZURE_TRANSLATOR_REGION;
  try {
    const response = await fetch(from ? `${ENDPOINT}&from=${encodeURIComponent(from)}` : ENDPOINT, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        ...(region ? { "Ocp-Apim-Subscription-Region": region } : {}),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(texts.map((Text) => ({ Text }))),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      safeLog.error(`Translator returned ${response.status}`);
      return null;
    }
    return (await response.json()) as AzureResult[];
  } catch (error) {
    safeLog.error("Translator request failed:", error);
    return null;
  }
}

/**
 * Translates each entry to English. Never throws for translator problems: an
 * entry that can't be translated comes back as "unavailable".
 */
export async function translateToEnglish(
  userId: string,
  entries: { field: string; text: string; from?: string }[]
): Promise<TranslationDraft[]> {
  const drafts: TranslationDraft[] = entries.map(({ field, text }) => ({
    field,
    original: text,
    language: "",
    english: text,
    status: "unavailable",
  }));
  const apply = (index: number, language: string, english: string) => {
    const unchanged =
      language === "en" || english.trim().toLowerCase() === drafts[index].original.toLowerCase();
    Object.assign(drafts[index], {
      language,
      english: unchanged ? drafts[index].original : english,
      status: unchanged ? "english" : "translated",
    });
  };

  const db = await getGFWLDatabase();
  const cache = db.collection<CachedTranslation>("translationCache");
  const pending = new Map<string, number[]>(); // source language -> entry indexes
  let requested = 0;

  for (const [index, { text, from = "" }] of entries.entries()) {
    if (from === "en" || (!from && skipsTranslation(text))) {
      apply(index, "en", text);
      continue;
    }
    const cached = await cache.findOne({ _id: cacheId(from, text) });
    if (cached) {
      apply(index, cached.language, cached.english);
    } else if (requested + text.length <= LIMITS.perRequest) {
      requested += text.length;
      pending.set(from, [...(pending.get(from) ?? []), index]);
    }
  }

  const now = new Date().toISOString();
  const siteCounter = `site:${now.slice(0, 7)}`;
  const userCounter = `user:${userId}:${now.slice(0, 10)}`;

  for (const [from, indexes] of pending) {
    const texts = indexes.map((index) => entries[index].text);
    const chars = texts.reduce((total, text) => total + text.length, 0);
    if (!(await reserve(userCounter, chars, LIMITS.perUserPerDay))) continue;
    if (!(await reserve(siteCounter, chars, LIMITS.sitePerMonth))) {
      await release(userCounter, chars);
      continue;
    }

    const results = await callAzure(texts, from);
    if (!results) {
      await Promise.all([release(userCounter, chars), release(siteCounter, chars)]);
      continue;
    }

    for (const [position, index] of indexes.entries()) {
      const language = from || results[position]?.detectedLanguage?.language || "";
      const english = results[position]?.translations[0]?.text;
      if (!english) continue;
      apply(index, language, english);
      await cache.updateOne(
        { _id: cacheId(from, entries[index].text) },
        { $setOnInsert: { language, english, createdAt: new Date() } },
        { upsert: true }
      );
    }
  }

  return drafts;
}
