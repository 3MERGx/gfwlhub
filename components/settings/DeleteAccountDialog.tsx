"use client";

import { useEffect, useRef, useState } from "react";
import {
  FaExclamationTriangle,
  FaTimes,
  FaSignOutAlt,
  FaFileAlt,
  FaUndo,
  FaLock,
} from "react-icons/fa";

const WHAT_HAPPENS = [
  { icon: FaSignOutAlt, text: "You're signed out." },
  {
    icon: FaFileAlt,
    text: 'Your submissions stay, shown as "Deleted Account".',
  },
  {
    icon: FaUndo,
    text: "Sign in again within 30 days to restore your account.",
  },
  { icon: FaLock, text: "After that, only the site's developers can." },
];

/** Asks for DELETE to be typed before the account is deleted. */
export default function DeleteAccountDialog({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  /** Throws if the account couldn't be deleted */
  onConfirm: () => Promise<void>;
}) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const dialogRef = useRef<HTMLFormElement>(null);

  // Take focus, and give it back to whatever opened the dialog
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => opener?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deleting) {
        onCancel();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      // Keep Tab inside the dialog
      const items = dialogRef.current.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input:not(:disabled)"
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialogRef.current.contains(document.activeElement);
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === dialogRef.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [deleting, onCancel]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (typed !== "DELETE" || deleting) return;
    setDeleting(true);
    setError("");
    try {
      await onConfirm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete account"
      );
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-scrim p-4">
      <form
        ref={dialogRef}
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-title"
        tabIndex={-1}
        className="bg-[rgb(var(--bg-card))] rounded-xl max-w-md w-full max-h-full overflow-y-auto border border-red-500/30 outline-none"
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <h3
            id="delete-account-title"
            className="flex items-center gap-3 text-xl font-bold text-[rgb(var(--text-primary))]"
          >
            <FaExclamationTriangle className="text-red-400" size={20} />
            Delete Account
          </h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] disabled:opacity-50"
          >
            <FaTimes size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <ul className="space-y-3">
            {WHAT_HAPPENS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-secondary))]">
                  <Icon size={13} aria-hidden />
                </span>
                <span className="text-sm text-[rgb(var(--text-primary))]">
                  {text}
                </span>
              </li>
            ))}
          </ul>

          <label className="block">
            <span className="mb-2 block font-medium text-[rgb(var(--text-primary))]">
              Type <span className="font-mono text-red-400">DELETE</span> to
              confirm
            </span>
            <input
              type="text"
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                setError("");
              }}
              placeholder="DELETE"
              autoCapitalize="characters"
              autoComplete="off"
              disabled={deleting}
              className="w-full px-4 py-2 bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg border border-[rgb(var(--border-color))] focus:border-red-500 focus:outline-none font-mono"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="bg-red-900/30 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex gap-3 border-t border-[rgb(var(--border-color))] p-5">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="flex-1 min-h-[44px] rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={deleting || typed !== "DELETE"}
            className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {deleting ? (
              <>
                <span
                  className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"
                  aria-hidden
                />
                Deleting...
              </>
            ) : (
              "Delete Account"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
