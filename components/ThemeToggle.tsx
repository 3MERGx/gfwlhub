"use client";

import { FaMoon, FaSun } from "react-icons/fa";
import { useSession } from "next-auth/react";
import { useTheme } from "./ThemeProvider";
import { saveAccountTheme } from "@/lib/account-theme";

interface ThemeToggleProps {
  className?: string;
  /** When set, renders as a full labeled control (label + icon). */
  label?: string;
}

export default function ThemeToggle({ className = "", label }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const { data: session } = useSession();
  const nextMode = theme === "dark" ? "light" : "dark";
  const ariaLabel =
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={() => {
        setTheme(nextMode);
        if (session?.user?.id) saveAccountTheme(session.user.id, nextMode);
      }}
      className={
        label
          ? `flex w-full items-center justify-between gap-3 rounded-md py-1 text-left text-sm text-nav-fg hover:bg-nav-fg/10 focus:outline-none focus:ring-2 focus:ring-nav-fg ${className}`
          : `rounded-md p-2 text-nav-fg hover:bg-nav-fg/10 focus:outline-none focus:ring-2 focus:ring-nav-fg ${className}`
      }
      aria-label={ariaLabel}
    >
      {label ? <span>{label}</span> : null}
      <span className={label ? "rounded-md p-2" : undefined} aria-hidden>
        <span key={theme} className="animate-pop">
          {theme === "dark" ? <FaSun size={16} /> : <FaMoon size={16} />}
        </span>
      </span>
    </button>
  );
}
