"use client";

import { useEffect } from "react";
import CheckDraw from "@/components/motion/CheckDraw";

const LEAVE_AFTER_MS = 5000;

/** The ending of account deletion, shown briefly before going home. */
export default function AccountDeleted({
  onContinue,
}: {
  onContinue: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onContinue, LEAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [onContinue]);

  return (
    <div className="container mx-auto px-4 py-16">
      <div role="status" className="max-w-md mx-auto text-center">
        <span className="animate-pop mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-olive text-white">
          <CheckDraw size={40} />
        </span>
        <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))] mb-2">
          Account deleted
        </h1>
        <p className="text-[rgb(var(--text-secondary))] mb-6">
          Sign in within 30 days to restore it. Taking you to the home page...
        </p>
        <button
          type="button"
          onClick={onContinue}
          className="min-h-[44px] rounded-lg bg-olive px-6 text-white hover:bg-olive-hover"
        >
          Go now
        </button>
      </div>
    </div>
  );
}
