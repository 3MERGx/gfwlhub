"use client";

import { useState } from "react";
import { FaChevronDown } from "react-icons/fa";

interface AccordionProps {
  title: string;
  content: React.ReactNode;
  footer?: React.ReactNode; // Additional content to show at the bottom of expanded content
  contentId?: string; // Optional id for content panel (enables aria-controls, role="region")
  /** Draw as a bordered card instead of a divided row. */
  card?: boolean;
  /** Controls beside the title, outside the toggle button (e.g. a drag handle). */
  leading?: React.ReactNode;
  actions?: React.ReactNode;
  /** Pass both to control the open state from outside. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const Accordion = ({
  title,
  content,
  footer,
  contentId,
  card = false,
  leading,
  actions,
  open,
  onOpenChange,
}: AccordionProps) => {
  const [ownOpen, setOwnOpen] = useState(false);
  const isOpen = open ?? ownOpen;
  const titleId = contentId ? `${contentId}-title` : undefined;

  return (
    <div
      className={
        card
          ? "rounded-xl border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))]"
          : "border-b border-[rgb(var(--border-color))]"
      }
    >
      {/* On a card the whole header row shades, including the handle and menu. */}
      <div
        className={`flex items-center gap-1 ${card ? (leading ? "pl-1.5" : "pl-1") : ""} ${actions ? "pr-1.5" : card ? "pr-1" : ""} ${
          card
            ? `transition-colors hover:bg-[rgb(var(--bg-card-alt))] ${isOpen ? "rounded-t-[11px]" : "rounded-[11px]"}`
            : ""
        }`}
      >
        {leading}
        <button
          type="button"
          className={`${card ? "" : "hover:bg-[rgb(var(--bg-card-alt))] "}flex-1 min-w-0 rounded-md px-2 sm:px-3 py-4 text-left flex justify-between items-center gap-3 text-[rgb(var(--text-primary))] active:scale-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-link min-h-[56px] sm:min-h-0`}
          onClick={() => {
            setOwnOpen(!isOpen);
            onOpenChange?.(!isOpen);
          }}
          aria-expanded={isOpen}
          {...(contentId && { "aria-controls": contentId, "aria-labelledby": titleId })}
        >
          <span
            {...(titleId && { id: titleId })}
            className="font-semibold text-base sm:text-lg leading-snug flex-1 min-w-0 text-left"
          >
            {title}
          </span>
          <span
            className={`flex-shrink-0 flex items-center justify-center text-[rgb(var(--text-muted))] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
            aria-hidden
          >
            <FaChevronDown size={14} />
          </span>
        </button>
        {actions}
      </div>

      <div
        {...(contentId && { id: contentId, role: "region" as const, "aria-labelledby": titleId })}
        inert={!isOpen}
        className={`grid transition-[grid-template-rows] duration-200 ease-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
        <div>
          <div className={`pt-1 pb-4 text-[rgb(var(--text-primary))] leading-relaxed [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 ${card ? "px-4 sm:px-5" : "px-2 sm:px-3"}`}>
            {content}
          </div>
          {footer && (
            <div className="px-2 sm:px-3 pt-3 pb-4 border-t border-[rgb(var(--border-color))]">
              {footer}
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};

export default Accordion;
