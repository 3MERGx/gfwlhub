"use client";

import { useState } from "react";
import { FaChevronDown, FaUndo } from "react-icons/fa";

export interface DeletedFaq {
  _id: string;
  question: string;
  deletedAt: string;
  deletedByName?: string;
}

/** Admin-only list of deleted FAQs, closed until asked for. */
export default function RecentlyDeleted({
  faqs,
  onRestore,
}: {
  faqs: DeletedFaq[];
  onRestore: (id: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);

  if (faqs.length === 0) return null;

  return (
    <section className="mt-6">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-sm font-medium text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]"
      >
        <FaChevronDown size={11} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        Recently deleted ({faqs.length})
      </button>

      {open && (
        <ul className="mt-1 divide-y divide-[rgb(var(--border-color))] rounded-xl border border-dashed border-[rgb(var(--border-color))]">
          {faqs.map((faq) => (
            <li key={faq._id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm text-[rgb(var(--text-primary))]">{faq.question}</p>
                <p className="text-xs text-[rgb(var(--text-muted))]">
                  Deleted {new Date(faq.deletedAt).toLocaleDateString()}
                  {faq.deletedByName ? ` by ${faq.deletedByName}` : ""}
                </p>
              </div>
              <button
                type="button"
                disabled={restoring === faq._id}
                aria-busy={restoring === faq._id}
                onClick={async () => {
                  setRestoring(faq._id);
                  await onRestore(faq._id);
                  setRestoring(null);
                }}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border border-[rgb(var(--border-color))] px-3 text-sm text-[rgb(var(--text-primary))] hover:bg-[rgb(var(--bg-card-alt))]"
              >
                <FaUndo size={11} aria-hidden />
                Restore
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
