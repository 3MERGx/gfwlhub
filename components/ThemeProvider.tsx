"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { prefersReducedMotion } from "@/lib/motion";

type Theme = "dark" | "light";

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme, options?: { animate?: boolean }) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Matches what the server renders; the saved choice is read after mounting.
  // The blocking script in layout.tsx has already applied the right class.
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    // Sync with localStorage (script already applied the class, just sync state)
    const savedTheme = localStorage.getItem("theme") as Theme | null;
    if (savedTheme && (savedTheme === "dark" || savedTheme === "light")) {
      setThemeState(savedTheme);
      // Ensure class is applied (should already be from script, but ensure it)
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    } else {
      // Default to dark - ensure class is applied
      setThemeState("dark");
      document.documentElement.classList.add("dark");
    }
  }, []);

  const setTheme = (newTheme: Theme, { animate = true } = {}) => {
    const root = document.documentElement;
    const commit = () => {
      setThemeState(newTheme);
      localStorage.setItem("theme", newTheme);
      root.classList.toggle("dark", newTheme === "dark");
    };

    if (
      !animate ||
      newTheme === theme ||
      !document.startViewTransition ||
      prefersReducedMotion()
    ) {
      commit();
      return;
    }

    // Wipe the new theme across the page. Per-element color transitions are
    // paused so the snapshot underneath the wipe is already the final color.
    root.classList.add("no-transition");
    document
      .startViewTransition(() => flushSync(commit))
      .finished.finally(() => root.classList.remove("no-transition"));
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}

