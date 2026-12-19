"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "gfwl_dashboard_sidebar_collapsed";
const CHANGE_EVENT = "gfwl-sidebar-change";

// Used when the browser blocks storage, so the toggle still works for this visit
let fallback = false;

function read() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return fallback;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function setCollapsed(value: boolean) {
  fallback = value;
  try {
    localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  } catch {
    // storage unavailable: `fallback` covers it
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Whether the desktop dashboard sidebar is collapsed. Remembered per browser. */
export function useSidebarCollapsed() {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  return [collapsed, setCollapsed] as const;
}
