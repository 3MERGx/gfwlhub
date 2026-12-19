"use client";

import { useEffect, useRef } from "react";

const HOLD_MS = 900;

/**
 * A button that acts only after being held down, filling as it goes. Letting go
 * early does nothing. Works with a pointer, or by holding Enter or Space.
 */
export default function HoldButton({
  onHeld,
  className = "",
  fillClassName = "bg-red-500/30",
  children,
  ...props
}: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  onHeld: () => void;
  fillClassName?: string;
}) {
  const fillRef = useRef<HTMLSpanElement>(null);
  const holding = useRef<Animation | null>(null);

  const cancel = () => {
    holding.current?.cancel();
    holding.current = null;
  };
  const start = () => {
    if (holding.current || !fillRef.current) return;
    // The fill shows how long is left, so it runs even with reduced motion.
    const animation = fillRef.current.animate(
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      { duration: HOLD_MS, easing: "linear", fill: "forwards" }
    );
    animation.onfinish = () => {
      holding.current = null;
      onHeld();
    };
    holding.current = animation;
  };

  // Don't fire if the button goes away mid-hold.
  useEffect(() => () => holding.current?.cancel(), []);

  const isHoldKey = (key: string) => key === "Enter" || key === " ";

  return (
    <button
      {...props}
      type="button"
      className={`relative overflow-hidden select-none touch-none ${className}`}
      onPointerDown={(e) => e.button === 0 && start()}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onBlur={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!isHoldKey(e.key)) return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={(e) => {
        if (!isHoldKey(e.key)) return;
        e.preventDefault();
        cancel();
      }}
      // Screen readers send a click with no press to hold.
      onClick={(e) => e.detail === 0 && onHeld()}
    >
      <span
        ref={fillRef}
        // Set through `transform`, the property the hold animates.
        style={{ transform: "scaleX(0)" }}
        className={`pointer-events-none absolute inset-0 origin-left ${fillClassName}`}
        aria-hidden
      />
      <span className="relative flex w-full items-center gap-3">{children}</span>
    </button>
  );
}
