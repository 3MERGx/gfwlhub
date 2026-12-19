"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";

// The last number each badge showed. Kept across page changes, so a badge only
// pops when there is something new to notice.
const lastShown = new Map<string, number>();

/** A count badge that pops when it appears or its number changes. */
export default function CountBadge({
  id,
  count,
  className,
}: {
  id: string;
  count: number;
  className: string;
}) {
  const badgeRef = useRef<HTMLSpanElement>(null);
  const previousCount = useRef(0);

  useEffect(() => {
    // Forget a queue that emptied, so it pops again when something arrives.
    // A count of 0 while the page is still loading doesn't count as emptied.
    if (count === 0 && previousCount.current > 0) lastShown.set(id, 0);
    previousCount.current = count;

    if (count === 0 || lastShown.get(id) === count) return;
    lastShown.set(id, count);
    if (prefersReducedMotion()) return;

    badgeRef.current?.animate(
      [
        { transform: "scale(0.4)" },
        { transform: "scale(1.35)", offset: 0.55 },
        { transform: "scale(0.92)", offset: 0.8 },
        { transform: "scale(1)" },
      ],
      { duration: 450, easing: "ease-out" }
    );
  }, [id, count]);

  if (count <= 0) return null;

  return (
    <span ref={badgeRef} className={className}>
      {count > 99 ? "99+" : count}
    </span>
  );
}
