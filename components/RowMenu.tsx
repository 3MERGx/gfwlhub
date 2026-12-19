"use client";

import { Fragment, useCallback, useEffect, useId, useRef, useState } from "react";
import { FaEllipsisH } from "react-icons/fa";
import HoldButton from "@/components/HoldButton";

export interface RowMenuItem {
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
  /** Needs the item held down, for actions that shouldn't happen by accident. */
  hold?: boolean;
  /** Draw a divider above this item. */
  divider?: boolean;
}

/** An overflow menu that grows out of the button that opened it. */
export default function RowMenu({ label, items }: { label: string; items: RowMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  const toggle = () => {
    if (!open) {
      const box = triggerRef.current?.getBoundingClientRect();
      const needed = items.length * 40 + 40;
      setAbove(Boolean(box && window.innerHeight - box.bottom < needed && box.top > needed));
    }
    setOpen(!open);
  };

  const enabledItems = () =>
    Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []
    );

  useEffect(() => {
    if (!open) return;
    enabledItems()[0]?.focus();
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, close]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
      return;
    }
    if (e.key === "Tab") {
      close(false);
      return;
    }
    const list = enabledItems();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      e.key === "ArrowDown" ? (at + 1) % list.length
      : e.key === "ArrowUp" ? (at - 1 + list.length) % list.length
      : e.key === "Home" ? 0
      : e.key === "End" ? list.length - 1
      : null;
    if (next === null) return;
    e.preventDefault();
    list[next]?.focus();
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        className={`flex h-10 w-10 items-center justify-center rounded-lg text-[rgb(var(--text-secondary))] hover:bg-[rgba(var(--text-primary),0.1)] hover:text-[rgb(var(--text-primary))] focus:outline-none focus-visible:ring-2 focus-visible:ring-link ${open ? "bg-[rgba(var(--text-primary),0.1)] text-[rgb(var(--text-primary))]" : ""}`}
      >
        <FaEllipsisH size={14} aria-hidden />
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onKeyDown}
          className={`animate-menu absolute right-0 z-40 w-52 rounded-xl border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] p-1.5 shadow-xl ${above ? "bottom-full mb-1" : "top-full mt-1"}`}
          style={{ transformOrigin: above ? "bottom right" : "top right" }}
        >
          {items.map((item) => {
            const select = () => {
              close(true);
              item.onSelect();
            };
            const itemClass = `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:bg-[rgb(var(--bg-card-alt))] focus-visible:bg-[rgb(var(--bg-card-alt))] ${item.danger ? "text-red-600 dark:text-red-400" : "text-[rgb(var(--text-primary))]"}`;
            const content = (
              <>
                <span className="flex w-4 justify-center" aria-hidden>
                  {item.icon}
                </span>
                {item.label}
              </>
            );
            return (
            <Fragment key={item.label}>
              {item.divider && (
                <div role="separator" className="my-1.5 border-t border-[rgb(var(--border-color))]" />
              )}
              {item.hold ? (
                <HoldButton role="menuitem" disabled={item.disabled} onHeld={select} className={itemClass}>
                  {content}
                </HoldButton>
              ) : (
                <button type="button" role="menuitem" disabled={item.disabled} onClick={select} className={itemClass}>
                  {content}
                </button>
              )}
            </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
