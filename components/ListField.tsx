"use client";

import { FaArrowDown, FaArrowUp, FaPlus, FaTrash } from "react-icons/fa";

interface ListFieldProps {
  id: string;
  label: string;
  /** What one row is called, for the button names. */
  itemName: string;
  placeholder: string;
  items: string[];
  onChange: (items: string[]) => void;
  /** Text in the add box that hasn't been added yet. */
  pending: string;
  onPendingChange: (value: string) => void;
  numbered?: boolean;
}

const INPUT =
  "min-w-0 bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-link border border-[rgb(var(--border-color))]";

const ROW_BUTTON =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[rgb(var(--text-secondary))] transition-colors hover:bg-[rgb(var(--bg-card-alt))] hover:text-[rgb(var(--text-primary))] focus:outline-none focus-visible:ring-2 focus-visible:ring-link disabled:opacity-30 disabled:hover:bg-transparent";

/** A list whose rows can be added, reworded, reordered and removed. */
export default function ListField({
  id,
  label,
  itemName,
  placeholder,
  items,
  onChange,
  pending,
  onPendingChange,
  numbered = false,
}: ListFieldProps) {
  const add = () => {
    if (!pending.trim()) return;
    onChange([...items, pending.trim()]);
    onPendingChange("");
  };

  const move = (from: number, to: number) => {
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
    // Focus follows the row, so it can be moved again.
    const end = to === 0 ? "down" : to === items.length - 1 ? "up" : null;
    const direction = end ?? (to < from ? "up" : "down");
    requestAnimationFrame(() =>
      document.getElementById(`${id}-${direction}-${to}`)?.focus()
    );
  };

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2"
      >
        {label}
      </label>
      <div className="flex gap-2 mb-2">
        <input
          id={id}
          type="text"
          value={pending}
          onChange={(e) => onPendingChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          className={`flex-1 ${INPUT}`}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={add}
          aria-label={`Add ${itemName}`}
          className="bg-olive hover:bg-olive-hover text-white px-4 py-2 rounded-lg transition-colors"
        >
          <FaPlus aria-hidden />
        </button>
      </div>
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item, index) => {
            const name = `${itemName} ${index + 1}`;
            return (
              <li key={index} className="flex flex-wrap items-center gap-1">
                {numbered && (
                  <span
                    aria-hidden
                    className="w-6 shrink-0 text-sm text-[rgb(var(--text-muted))]"
                  >
                    {index + 1}.
                  </span>
                )}
                {/* On phones the buttons drop to their own line */}
                <textarea
                  value={item}
                  rows={1}
                  aria-label={name}
                  onChange={(e) =>
                    onChange(
                      items.map((other, i) =>
                        i === index ? e.target.value.replace(/\n/g, " ") : other
                      )
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.preventDefault();
                  }}
                  className={`flex-1 resize-none text-sm field-sizing-content ${INPUT}`}
                />
                <div className="flex w-full justify-end sm:w-auto">
                  <button
                    id={`${id}-up-${index}`}
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                    aria-label={`Move ${name} up`}
                    className={ROW_BUTTON}
                  >
                    <FaArrowUp size={12} aria-hidden />
                  </button>
                  <button
                    id={`${id}-down-${index}`}
                    type="button"
                    disabled={index === items.length - 1}
                    onClick={() => move(index, index + 1)}
                    aria-label={`Move ${name} down`}
                    className={ROW_BUTTON}
                  >
                    <FaArrowDown size={12} aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(items.filter((_, i) => i !== index))}
                    aria-label={`Remove ${name}`}
                    className={`${ROW_BUTTON} !text-red-400 hover:!text-red-300`}
                  >
                    <FaTrash size={13} aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
