import { useCallback, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { prefersReducedMotion } from "@/lib/motion";

/** Distance from the top or bottom of the window where dragging scrolls it. */
const EDGE = 80;

/**
 * Drag to reorder with lift: the grabbed row rises and follows the pointer
 * while the others make room. Works with mouse, touch and pen.
 *
 * Rows are the direct children of one container and carry `data-sort-item`.
 * Call the returned function from the drag handle's `onPointerDown`.
 */
export function useDragReorder(onReorder: (from: number, to: number) => void) {
  const cancelRef = useRef<(() => void) | null>(null);
  const reorderRef = useRef(onReorder);
  reorderRef.current = onReorder;

  useEffect(() => () => cancelRef.current?.(), []);

  return useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || cancelRef.current) return;
    const handle = event.currentTarget;
    const item = handle.closest<HTMLElement>("[data-sort-item]");
    const list = item?.parentElement;
    if (!item || !list) return;
    event.preventDefault();

    const items = Array.from(
      list.querySelectorAll<HTMLElement>(":scope > [data-sort-item]")
    );
    const from = items.indexOf(item);
    const boxes = items.map((el) => ({ top: el.offsetTop, height: el.offsetHeight }));
    const own = boxes[from];
    const gap =
      boxes.length > 1 ? boxes[1].top - (boxes[0].top + boxes[0].height) : 0;
    const startY = event.clientY + window.scrollY;
    let pointerY = event.clientY;
    let to = from;
    let frame = 0;

    const { pointerId } = event;
    handle.setPointerCapture(pointerId);
    items.forEach((el) => {
      el.style.transition = el === item ? "none" : "transform 180ms ease";
    });
    item.style.position = "relative";
    item.style.zIndex = "30";
    item.dataset.lifted = "true";

    const move = () => {
      const dy = pointerY + window.scrollY - startY;
      item.style.transform = `translateY(${dy}px)`;

      // A row is passed once the dragged edge crosses its middle.
      to = from;
      boxes.forEach((box, i) => {
        const middle = box.top + box.height / 2;
        if (i > from && own.top + dy + own.height > middle) to = i;
        if (i < from && own.top + dy < middle) to = Math.min(to, i);
      });

      const shift = own.height + gap;
      items.forEach((el, i) => {
        if (el === item) return;
        const offset = i > from && i <= to ? -shift : i < from && i >= to ? shift : 0;
        el.style.transform = offset ? `translateY(${offset}px)` : "";
      });
    };

    const autoScroll = () => {
      const step = pointerY < EDGE ? -10 : pointerY > window.innerHeight - EDGE ? 10 : 0;
      if (step) {
        window.scrollBy(0, step);
        move();
      }
      frame = requestAnimationFrame(autoScroll);
    };
    frame = requestAnimationFrame(autoScroll);

    const stopListening = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      document.removeEventListener("keydown", onKey, true);
    };

    const reset = () => {
      items.forEach((el) => {
        el.style.transition = "none";
        el.style.transform = "";
        el.style.zIndex = "";
        el.style.position = "";
      });
      delete item.dataset.lifted;
      requestAnimationFrame(() => items.forEach((el) => (el.style.transition = "")));
      cancelRef.current = null;
    };

    const drop = (target: number) => {
      stopListening();
      const slot = boxes[target];
      const rest =
        target > from ? slot.top + slot.height - (own.top + own.height) : slot.top - own.top;

      // Settle into the slot first, then commit the new order underneath.
      item.style.transition = "transform 180ms ease, scale 180ms ease, box-shadow 180ms ease";
      item.style.transform = `translateY(${rest}px)`;
      delete item.dataset.lifted;
      if (target === from) {
        items.forEach((el) => el !== item && (el.style.transform = ""));
      }

      setTimeout(
        () => {
          reset();
          if (target !== from) {
            // The rows are already where they belong, so skip the list's glide.
            list.dataset.still = "true";
            flushSync(() => reorderRef.current(from, target));
          }
        },
        prefersReducedMotion() ? 0 : 190
      );
    };

    function onMove(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      pointerY = e.clientY;
      move();
    }
    function onUp(e: PointerEvent) {
      if (e.pointerId === pointerId) drop(to);
    }
    function onCancel(e: PointerEvent) {
      if (e.pointerId === pointerId) drop(from);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      // Cancel the drag without also closing a dialog around the list.
      e.preventDefault();
      e.stopPropagation();
      drop(from);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    document.addEventListener("keydown", onKey, true);
    cancelRef.current = () => {
      stopListening();
      reset();
    };
  }, []);
}
