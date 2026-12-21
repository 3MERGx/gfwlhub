"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";

const KEY = "gfwl_consent";
const OPEN_EVENT = "gfwl:cookie-settings";

type Choice = "accepted" | "declined";

/** Reopens the popup, so a choice can be changed. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
    >
      Cookie settings
    </button>
  );
}

/** The cookie popup. Statistics only load once they are accepted. */
export default function CookieConsent() {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      // Storage is blocked, so the popup shows on each visit.
    }
    if (saved === "accepted" || saved === "declined") setChoice(saved);
    else setOpen(true);

    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  const choose = (next: Choice) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // The choice still applies to this visit.
    }
    // A script that already loaded only stops on reload.
    if (choice === "accepted" && next === "declined") window.location.reload();
    setChoice(next);
    setOpen(false);
  };

  const buttonClass =
    "min-h-[44px] flex-1 cursor-pointer rounded-lg px-4 text-sm font-medium transition-[color,background-color,border-color,transform] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-link/50 sm:flex-none";

  return (
    <>
      {choice === "accepted" && (
        <>
          <SpeedInsights />
          <Analytics />
        </>
      )}
      {open && (
        <div
          role="dialog"
          aria-label="Cookies"
          className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-3xl rounded-xl border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] p-4 shadow-xl sm:flex sm:items-center sm:gap-4"
        >
          <p className="text-sm text-[rgb(var(--text-secondary))]">
            We use cookies needed for sign-in and security. With your OK, we also
            measure visits and page speed.{" "}
            <Link href="/privacy" className="text-link underline underline-offset-2">
              Privacy Policy
            </Link>
          </p>
          <div className="mt-3 flex gap-2 sm:mt-0">
            <button
              type="button"
              onClick={() => choose("declined")}
              className={`${buttonClass} border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] hover:border-link hover:bg-olive/20`}
            >
              Decline
            </button>
            <button
              type="button"
              onClick={() => choose("accepted")}
              className={`${buttonClass} bg-olive text-white hover:bg-olive-hover`}
            >
              Accept
            </button>
          </div>
        </div>
      )}
    </>
  );
}
