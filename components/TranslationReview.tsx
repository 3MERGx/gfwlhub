"use client";

import { getFieldDisplayName } from "@/lib/field-display";
import {
  LANGUAGE_CHOICES,
  languageLabel,
  type TranslationDraft,
} from "@/lib/translation-shared";

export function translationFieldLabel(field: string): string {
  if (field === "reason") return "Reason";
  if (field === "submitterNotes") return "Notes";
  return getFieldDisplayName(field);
}

/** Lets the submitter fix the detected language and the English before sending. */
export default function TranslationReview({
  drafts,
  onLanguage,
  onEnglish,
}: {
  drafts: TranslationDraft[];
  onLanguage: (index: number, language: string) => void;
  onEnglish: (index: number, english: string) => void;
}) {
  const inputClass =
    "w-full rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] px-3 py-2 text-sm text-[rgb(var(--text-primary))] focus:border-link focus:outline-none";

  return (
    <div role="status" className="space-y-4 rounded-lg border border-link/30 bg-olive/10 p-4">
      <p className="text-sm font-semibold text-[rgb(var(--text-primary))]">
        Check the English translation, then submit again.
      </p>
      {drafts.map((draft, index) =>
        draft.status === "translated" ? (
          <div key={index} className="space-y-2">
            <label className="flex flex-wrap items-center gap-2 text-sm text-[rgb(var(--text-secondary))]">
              {translationFieldLabel(draft.field)}, detected language:
              <select
                value={draft.language}
                onChange={(e) => onLanguage(index, e.target.value)}
                className={`${inputClass} !w-auto`}
              >
                {[...new Set([draft.language, ...LANGUAGE_CHOICES])].map((code) => (
                  <option key={code} value={code}>
                    {languageLabel(code)}
                  </option>
                ))}
              </select>
            </label>
            <p lang={draft.language} dir="auto" className="whitespace-pre-wrap break-words text-sm text-[rgb(var(--text-muted))]">
              {draft.original}
            </p>
            <textarea
              value={draft.english}
              onChange={(e) => onEnglish(index, e.target.value)}
              aria-label={`English translation of ${translationFieldLabel(draft.field)}`}
              rows={3}
              className={inputClass}
            />
          </div>
        ) : null
      )}
    </div>
  );
}
