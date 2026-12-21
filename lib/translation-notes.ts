/** Server-side check of the translation notes a form sends with a submission. */
import { sanitizeString } from "@/lib/security";
import type { TranslationNote } from "@/lib/translation-shared";

export function sanitizeTranslationNotes(value: unknown): TranslationNote[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 20).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const { field, language, original, english } = item as Record<string, unknown>;
    const note = {
      field: sanitizeString(String(field || ""), 100),
      language: /^[A-Za-z]{2,3}(-[A-Za-z]{2,4})?$/.test(String(language)) ? String(language) : "",
      original: sanitizeString(String(original || ""), 5000),
      english: sanitizeString(String(english || ""), 5000),
    };
    return note.field && note.original ? [note] : [];
  });
}
