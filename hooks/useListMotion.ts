import { useCallback, useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";

type Position = { x: number; y: number; el: HTMLElement };

/**
 * Motion for lists. Attach the returned ref to the list container.
 * - Children marked with `data-flip="<id>"` glide to their new position when
 *   the list is reordered.
 * - When `page` changes, the list slides in from the side you are heading to.
 */
export function useListMotion(page = 1) {
  const containerRef = useRef<HTMLElement | null>(null);
  const positions = useRef(new Map<string, Position>());
  const previousPage = useRef(page);

  const ref = useCallback((node: HTMLElement | null) => {
    if (node !== containerRef.current) positions.current.clear();
    containerRef.current = node;
  }, []);

  useLayoutEffect(() => {
    const pageChange = page - previousPage.current;
    previousPage.current = page;

    const container = containerRef.current;
    if (!container) return;

    const next = new Map<string, Position>();
    container.querySelectorAll<HTMLElement>("[data-flip]").forEach((el) => {
      // Hidden layouts (another breakpoint) have no position to compare.
      if (!el.offsetParent) return;
      const sameParent = el.offsetParent === container.offsetParent;
      next.set(el.dataset.flip!, {
        x: el.offsetLeft - (sameParent ? container.offsetLeft : 0),
        y: el.offsetTop - (sameParent ? container.offsetTop : 0),
        el,
      });
    });

    // A collapsed row already moved its neighbours; don't move them twice.
    const collapsed = [...positions.current].some(
      ([id, p]) => !next.has(id) && p.el.dataset.collapsed
    );
    const previous = positions.current;
    positions.current = next;

    // Set by drag-to-reorder, which has already moved the rows into place.
    if (container.dataset.still) {
      delete container.dataset.still;
      return;
    }

    if (prefersReducedMotion()) return;

    if (pageChange) {
      container.animate(
        [
          { opacity: 0, transform: `translateX(${pageChange > 0 ? 24 : -24}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 220, easing: "ease-out" }
      );
    } else if (!collapsed && [...next.keys()].join() !== [...previous.keys()].join()) {
      // Same order means rows only moved because the layout changed (a resize,
      // a row expanding), and the remembered positions are out of date.
      next.forEach((position, id) => {
        const old = previous.get(id);
        if (!old) return;
        const dx = old.x - position.x;
        const dy = old.y - position.y;
        if (!dx && !dy) return;
        position.el.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
          { duration: 250, easing: "ease-in-out" }
        );
      });
    }
  });

  return ref;
}
