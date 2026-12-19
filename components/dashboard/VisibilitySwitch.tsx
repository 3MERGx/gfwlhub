"use client";

import { useEffect, useRef, useState } from "react";

const HOLD_MS = 900;
const KNOB_ON = "translateX(1.375rem)";
const KNOB_OFF = "translateX(0.125rem)";

/**
 * Public/hidden switch for a game. Turning it on is one press. Turning it off
 * takes a hold, with the knob sliding over as it goes, so a stray click can't
 * hide a game. Screen readers send a plain click, which switches either way.
 */
export default function VisibilitySwitch({
  on,
  busy,
  name,
  onChange,
}: {
  on: boolean;
  busy?: boolean;
  /** What is being switched, for screen readers */
  name: string;
  onChange: (next: boolean) => void;
}) {
  const knobRef = useRef<HTMLSpanElement>(null);
  const drainRef = useRef<HTMLSpanElement>(null);
  const animations = useRef<Animation[]>([]);
  const holding = useRef(false);
  // Letting go after a hold must not switch the game straight back on.
  const pressedWhileOn = useRef(false);
  const keyHeld = useRef(false);
  const [hint, setHint] = useState(false);

  const reset = () => {
    animations.current.forEach((animation) => animation.cancel());
    animations.current = [];
    holding.current = false;
  };

  const start = () => {
    if (holding.current || !knobRef.current || !drainRef.current) return;
    holding.current = true;
    setHint(false);
    const timing: KeyframeAnimationOptions = {
      duration: HOLD_MS,
      easing: "linear",
      fill: "forwards",
    };
    const knob = knobRef.current.animate(
      [{ transform: KNOB_ON }, { transform: KNOB_OFF }],
      timing
    );
    const drain = drainRef.current.animate(
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      timing
    );
    knob.onfinish = () => {
      holding.current = false;
      onChange(false);
    };
    animations.current = [knob, drain];
  };

  const release = () => {
    if (!holding.current) return;
    reset();
    setHint(true);
  };

  // Once the change is saved (or refused), show what is actually true.
  useEffect(() => {
    if (!busy) reset();
  }, [on, busy]);

  // Don't fire if the switch goes away mid-hold.
  useEffect(() => reset, []);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), 2000);
    return () => clearTimeout(timer);
  }, [hint]);

  const isHoldKey = (key: string) => key === "Enter" || key === " ";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`${name} is public`}
      aria-busy={busy}
      disabled={busy}
      title={on ? "Press and hold to hide" : "Make public"}
      className="flex min-h-[44px] select-none touch-none items-center gap-2 px-1 disabled:opacity-60"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        pressedWhileOn.current = on;
        if (on) start();
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onBlur={release}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!isHoldKey(e.key)) return;
        // A held key repeats, which would press the button again and again.
        if (e.repeat) return e.preventDefault();
        if (!on) return;
        e.preventDefault();
        keyHeld.current = true;
        start();
      }}
      onKeyUp={(e) => {
        if (!isHoldKey(e.key) || !keyHeld.current) return;
        e.preventDefault();
        keyHeld.current = false;
        release();
      }}
      onClick={(e) => {
        // detail is 0 when there was no press to hold.
        if (e.detail === 0) onChange(!on);
        else if (!pressedWhileOn.current) onChange(true);
      }}
    >
      <span
        className={`min-w-[5.5rem] text-right text-xs font-medium ${
          on && !hint
            ? "text-[rgb(var(--text-primary))]"
            : "text-[rgb(var(--text-muted))]"
        }`}
        aria-live="polite"
      >
        {hint ? "Hold to hide" : on ? "Public" : "Hidden"}
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 overflow-hidden rounded-full ${
          on ? "bg-olive" : "bg-[rgb(var(--border-color))]"
        }`}
        aria-hidden
      >
        <span
          ref={drainRef}
          style={{ transform: "scaleX(0)" }}
          className="absolute inset-0 origin-right bg-[rgb(var(--border-color))]"
        />
        <span
          ref={knobRef}
          style={{ transform: on ? KNOB_ON : KNOB_OFF }}
          className="absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow"
        />
      </span>
    </button>
  );
}
