/** Types and helpers for translating submissions, used by the forms and the APIs. */

/** One piece of submitted text, and what the translator made of it. */
export interface TranslationDraft {
  field: string;
  original: string;
  /** Detected (or chosen) language code; empty when it wasn't checked. */
  language: string;
  /** English that will be submitted; the original when nothing changed. */
  english: string;
  status: "english" | "translated" | "unavailable";
}

/** What reviewers are shown next to a translated (or unchecked) value. */
export interface TranslationNote {
  field: string;
  language: string;
  original: string;
  /** Empty when the text could not be translated. */
  english: string;
}

/** Longer free-text fields. Names and titles are left as typed. */
export const TRANSLATED_FIELDS: ReadonlySet<string> = new Set([
  "description",
  "instructions",
  "knownIssues",
  "communityTips",
  "activationNotes",
]);

export const LANGUAGE_CHOICES = [
  "en", "es", "fr", "de", "it", "pt", "ru", "uk", "pl", "cs", "hu", "ro",
  "nl", "sv", "da", "nb", "fi", "el", "tr", "he", "ar", "hi", "th", "vi",
  "id", "ja", "ko", "zh-Hans", "zh-Hant",
];

function nameIn(code: string, locale: string): string {
  try {
    const name = new Intl.DisplayNames([locale], { type: "language" }).of(code) || code;
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  } catch {
    return code;
  }
}

/** "Español (Spanish)" */
export function languageLabel(code: string): string {
  const own = nameIn(code, code);
  const english = nameIn(code, "en");
  return own === english ? english : `${own} (${english})`;
}

/**
 * The text entries of a field's value that are new compared with the saved one.
 * Lists and multi-line strings are handled entry by entry.
 */
export function newEntries(
  field: string,
  value: unknown,
  currentValue?: unknown
): { field: string; text: string }[] {
  const toList = (input: unknown) =>
    (Array.isArray(input) ? input : [input]).filter(
      (item): item is string => typeof item === "string" && item.trim() !== ""
    );
  const existing = new Set(toList(currentValue).map((item) => item.trim()));
  return toList(value)
    .filter((item) => !existing.has(item.trim()))
    .map((text) => ({ field, text: text.trim() }));
}

/** Swaps each translated entry of a value for its English. */
export function toEnglish<T>(field: string, value: T, drafts: TranslationDraft[]): T {
  const swap = (item: string) =>
    drafts.find((d) => d.field === field && d.original === item.trim())?.english.trim() || item;
  if (typeof value === "string") return swap(value) as T;
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === "string" ? swap(item) : item)) as T;
  }
  return value;
}

export function toNotes(drafts: TranslationDraft[]): TranslationNote[] {
  return drafts.flatMap(({ field, language, original, english, status }) => {
    if (status === "unavailable") return [{ field, language: "", original, english: "" }];
    return english.trim() && english.trim() !== original
      ? [{ field, language, original, english: english.trim() }]
      : [];
  });
}
