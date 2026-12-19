export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Collapses a list row before it is removed from state. Resolves once the row
 * is closed. Call `restoreIfStillThere` after updating state, so a row that was
 * not actually removed (failed request, filter keeps it) shows up again.
 */
export async function collapseRow(
  id: string
): Promise<{ restoreIfStillThere: () => void }> {
  const nothing = { restoreIfStillThere: () => {} };
  if (typeof document === "undefined" || prefersReducedMotion()) return nothing;

  const el = document.querySelector<HTMLElement>(
    `[data-flip="${CSS.escape(id)}"]`
  );
  if (!el) return nothing;

  el.style.overflow = "hidden";
  el.dataset.collapsed = "true";
  const animation = el.animate(
    [
      { height: `${el.offsetHeight}px`, opacity: 1 },
      {
        height: "0px",
        opacity: 0,
        paddingTop: "0px",
        paddingBottom: "0px",
        marginTop: "0px",
        marginBottom: "0px",
        borderTopWidth: "0px",
        borderBottomWidth: "0px",
      },
    ],
    { duration: 220, easing: "ease-in-out", fill: "forwards" }
  );
  // A hidden tab never finishes animations, so don't wait on it forever.
  await Promise.race([
    animation.finished.catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 400)),
  ]);

  return {
    restoreIfStillThere: () => {
      // Give React a moment to commit the state update first.
      setTimeout(() => {
        if (!el.isConnected) return;
        animation.cancel();
        el.style.overflow = "";
        delete el.dataset.collapsed;
      }, 100);
    },
  };
}
