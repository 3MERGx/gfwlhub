"use client";

import { useState } from "react";
import { useCSRF } from "@/hooks/useCSRF";
import { getFieldDisplayName } from "@/lib/field-display";

const REVIEWER_RESULT: Record<string, string> = {
  removed: "The reviewer is now a regular user and can't apply again.",
  blocked: "The account can't apply to review again.",
  staff: "The approver is an admin or developer, so their access wasn't changed.",
  kept: "The approver's access wasn't changed.",
  unknown: "The approver's account couldn't be found.",
};

interface FlagResult {
  restored: string[];
  skipped: string[];
  reviewer: string;
}

/** Admin action on an approved change: undo it and deal with who approved it. */
export default function FlagPiratedPanel({
  logId,
  reviewerName,
  isStaff,
  isFaq,
  onFlagged,
}: {
  logId: string;
  reviewerName: string;
  /** Approved by an admin, whose access this never changes */
  isStaff: boolean;
  isFaq: boolean;
  onFlagged: () => void;
}) {
  const { csrfToken } = useCSRF();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [removeAccess, setRemoveAccess] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<FlagResult | null>(null);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/audit-logs/${logId}/flag-pirated`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ reason, removeAccess }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Couldn't flag this change");
      setResult(data as FlagResult);
      onFlagged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't flag this change");
    } finally {
      setBusy(false);
    }
  };

  const names = (fields: string[]) => fields.map(getFieldDisplayName).join(", ");

  if (result) {
    return (
      <div
        role="status"
        className="rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] p-4 space-y-1 text-sm text-[rgb(var(--text-primary))]"
      >
        {isFaq ? (
          <p>
            {result.restored.length > 0
              ? "The FAQ was removed. It's in Recently deleted."
              : "The FAQ was edited or already removed, so check it by hand."}
          </p>
        ) : (
          <>
            <p>
              {result.restored.length > 0
                ? `Undone: ${names(result.restored)}.`
                : "Nothing was undone."}
            </p>
            {result.skipped.length > 0 && (
              <p className="text-yellow-700 dark:text-yellow-400">
                Changed since, so check by hand: {names(result.skipped)}.
              </p>
            )}
          </>
        )}
        <p>{REVIEWER_RESULT[result.reviewer]}</p>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full cursor-pointer rounded-lg border border-red-500 px-4 py-2 text-red-600 dark:text-red-400 hover:bg-red-500/10 active:scale-[0.98] transition"
      >
        Flag as pirated
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-red-500 p-4 space-y-3 text-sm">
      <p className="text-[rgb(var(--text-primary))]">
        {isFaq
          ? "The FAQ comes off the site and is kept in Recently deleted."
          : "Fields that still hold this change go back to their earlier values."}
      </p>
      <label className="block text-[rgb(var(--text-secondary))]">
        Why is it pirated?
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={1000}
          className="mt-1 w-full rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] p-2 text-[rgb(var(--text-primary))] focus:border-link focus:outline-none"
        />
      </label>
      {isStaff ? (
        <p className="text-[rgb(var(--text-secondary))]">
          {reviewerName} approved this as an admin, so their access stays.
        </p>
      ) : (
        <label className="flex items-start gap-2 cursor-pointer text-[rgb(var(--text-primary))]">
          <input
            type="checkbox"
            checked={removeAccess}
            onChange={(e) => setRemoveAccess(e.target.checked)}
            className="mt-1"
          />
          <span>
            Remove {reviewerName}&apos;s reviewer access and block them from applying
            again. Untick for an honest mistake.
          </span>
        </label>
      )}
      {error && (
        <p role="alert" className="text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={busy}
          className="flex-1 cursor-pointer rounded-lg border border-[rgb(var(--border-color))] px-4 py-2 text-[rgb(var(--text-primary))] hover:border-link disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={busy || !reason.trim() || !csrfToken}
          className="flex-1 cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Working…" : "Undo and flag"}
        </button>
      </div>
    </div>
  );
}
