"use client";

import { useEffect, useId, useRef, useState } from "react";
import AnchoredPopover from "@/components/AnchoredPopover";
import CountUp from "@/components/motion/CountUp";

interface QueueCountItem {
  label: string;
  value: number;
  tone?: "default" | "warning" | "success" | "danger";
  /** Shown via (i) — use for jargon like Superseded, not obvious labels. */
  description?: string;
  /** Makes the count a filter button. Don't combine with `description`. */
  onSelect?: () => void;
  /** Whether that filter is on */
  active?: boolean;
}

interface QueueCountsProps {
  items: QueueCountItem[];
  /** Holds the space for the numbers instead of showing zeros */
  loading?: boolean;
}

const TONE_CLASS: Record<NonNullable<QueueCountItem["tone"]>, string> = {
  default: "text-[rgb(var(--text-primary))]",
  warning: "text-warning",
  success: "text-success",
  danger: "text-danger",
};

function StatHint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCloseTimer = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimer.current = setTimeout(() => setOpen(false), 160);
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      const popover = document.getElementById(tooltipId);
      if (rootRef.current && target && rootRef.current.contains(target)) {
        return;
      }
      if (popover && target && popover.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, [open, tooltipId]);

  return (
    <span
      ref={rootRef}
      className="stat-info"
      onMouseEnter={() => {
        clearCloseTimer();
        setOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        className="stat-info-btn"
        aria-label="What this means"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => {
          clearCloseTimer();
          setOpen(true);
        }}
        onBlur={scheduleClose}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          clearCloseTimer();
          const pointerType =
            "pointerType" in event.nativeEvent
              ? event.nativeEvent.pointerType
              : "mouse";
          if (pointerType === "touch") {
            setOpen((current) => !current);
            return;
          }
          setOpen(true);
        }}
      >
        i
      </button>
      <AnchoredPopover
        open={open}
        anchorRef={rootRef}
        id={tooltipId}
        className="stat-info-tip-panel"
        onMouseEnter={() => {
          clearCloseTimer();
          setOpen(true);
        }}
        onMouseLeave={scheduleClose}
      >
        {text}
      </AnchoredPopover>
    </span>
  );
}

export default function QueueCounts({ items, loading }: QueueCountsProps) {
  return (
    <div
      className={`flex flex-wrap mb-5 ${
        items.some((item) => item.onSelect) ? "gap-2" : "gap-x-6 gap-y-2"
      }`}
    >
      {items.map((item) => {
        const value = (
          <p
            className={`dashboard-stat-value text-lg ${TONE_CLASS[item.tone ?? "default"]}`}
          >
            {loading ? (
              <span className="inline-block h-5 w-8 animate-pulse rounded bg-[rgb(var(--bg-card-alt))] align-middle" />
            ) : (
              <CountUp value={item.value} />
            )}
          </p>
        );
        if (item.onSelect) {
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onSelect}
              aria-pressed={item.active}
              className={`min-w-[5.5rem] rounded-lg border px-3 py-2 text-left transition-colors ${
                item.active
                  ? "border-[rgb(var(--color-primary))] bg-[rgba(var(--color-primary),0.14)]"
                  : "border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] hover:border-[rgb(var(--color-primary))]"
              }`}
            >
              <span className="dashboard-label mb-0.5 block">{item.label}</span>
              {value}
            </button>
          );
        }
        return (
          <div key={item.label} className="min-w-[4.5rem]">
            <p className="dashboard-label mb-0.5 inline-flex items-center">
              {item.label}
              {item.description ? <StatHint text={item.description} /> : null}
            </p>
            {value}
          </div>
        );
      })}
    </div>
  );
}
