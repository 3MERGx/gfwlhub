"use client";

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { useTheme } from "./ThemeProvider";

/** Applies the theme saved on the account when someone is signed in. */
export function ThemeSync() {
  const { data: session } = useSession();
  const { setTheme } = useTheme();
  const userId = session?.user?.id;
  const setThemeRef = useRef(setTheme);
  setThemeRef.current = setTheme;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const before = localStorage.getItem("theme");

    fetch(`/api/users/${userId}/settings`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        // A choice made while this was loading wins
        if (cancelled || localStorage.getItem("theme") !== before) return;
        if (data?.theme === "dark" || data?.theme === "light") {
          // No wipe: this isn't something the visitor just clicked
          setThemeRef.current(data.theme, { animate: false });
        }
      })
      .catch(() => {
        // Keep this device's theme
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  return null;
}
