import { useEffect, useState } from "react";

/**
 * Staggers rows in as they take over from a loading skeleton. Put the returned
 * class on the element that holds the rows. It only happens on arrival, not
 * again when you search, sort, or a live update comes in.
 */
export function useEntrance(loading: boolean) {
  const [entering, setEntering] = useState(true);

  useEffect(() => {
    if (loading) {
      setEntering(true);
      return;
    }
    const timer = setTimeout(() => setEntering(false), 800);
    return () => clearTimeout(timer);
  }, [loading]);

  return !loading && entering ? "stagger-in" : "";
}
