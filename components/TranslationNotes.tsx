import { translationFieldLabel } from "@/components/TranslationReview";
import { languageLabel, type TranslationNote } from "@/lib/translation-shared";

/** Shows reviewers what the submitter originally typed. Links stay plain text. */
export default function TranslationNotes({ notes }: { notes?: TranslationNote[] }) {
  if (!notes?.length) return null;
  return (
    <div className="review-field space-y-3">
      <h3 className="text-sm font-medium text-[rgb(var(--text-primary))]">
        Original text
      </h3>
      {notes.map((note, index) => (
        <div key={index} className="text-sm text-[rgb(var(--text-secondary))]">
          <p className="text-xs text-[rgb(var(--text-muted))]">
            {translationFieldLabel(note.field)}
            {": "}
            {note.english
              ? `translated from ${languageLabel(note.language)}`
              : "not checked for translation"}
          </p>
          <p dir="auto" className="whitespace-pre-wrap break-words">
            {note.original}
          </p>
        </div>
      ))}
    </div>
  );
}
