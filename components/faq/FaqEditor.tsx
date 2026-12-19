"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  FaBold,
  FaGripVertical,
  FaItalic,
  FaLink,
  FaPlus,
  FaTimes,
  FaTrash,
  FaUnderline,
  FaUnlink,
} from "react-icons/fa";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useDragReorder } from "@/hooks/useDragReorder";
import {
  AnswerParts,
  EMPTY_ANSWER,
  composeAnswer,
  escapeHtml,
  isSafeLinkUrl,
  normalizeLinkUrl,
  parseAnswer,
  splitSteps,
} from "@/lib/faq-answer";

export const QUESTION_MAX = 500;
export const ANSWER_MAX = 5000;
const LINK_URL_MAX = 2000;

const FIELD =
  "w-full rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] px-3.5 py-2.5 text-base sm:text-sm text-[rgb(var(--text-primary))] placeholder:text-[rgb(var(--text-muted))] focus:border-link focus:outline-none focus:ring-2 focus:ring-link/30";
const LABEL = "block text-sm font-semibold text-[rgb(var(--text-primary))] mb-1.5";
const HINT = "text-xs text-[rgb(var(--text-secondary))]";
const SECONDARY =
  "rounded-lg border border-[rgb(var(--border-color))] px-4 py-2.5 text-sm font-medium text-[rgb(var(--text-primary))] hover:bg-[rgb(var(--bg-card-alt))] focus:outline-none focus-visible:ring-2 focus-visible:ring-link";
const PRIMARY =
  "rounded-lg bg-olive px-4 py-2.5 text-sm font-medium text-white hover:bg-olive-hover disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-link focus-visible:ring-offset-2";

/* ---------- Introduction: a small rich text box ---------- */

function IntroEditor({
  labelId,
  initialHtml,
  onChange,
}: {
  labelId: string;
  initialHtml: string;
  onChange: (html: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const [active, setActive] = useState({ bold: false, italic: false, underline: false, link: false });
  const [linkError, setLinkError] = useState("");

  // Seed once; after that the box owns its contents.
  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = initialHtml;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changed = () => onChange(editorRef.current?.innerHTML ?? "");

  const linkAtCursor = () => {
    const node = document.getSelection()?.anchorNode;
    const element = node instanceof Element ? node : node?.parentElement;
    const link = element?.closest("a");
    return link && editorRef.current?.contains(link) ? link : null;
  };

  const refresh = () =>
    setActive({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      link: Boolean(linkAtCursor()),
    });

  const run = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    changed();
    refresh();
  };

  const openLink = () => {
    const selection = document.getSelection();
    savedRange.current =
      selection && selection.rangeCount && editorRef.current?.contains(selection.anchorNode)
        ? selection.getRangeAt(0).cloneRange()
        : null;
    setLinkError("");
    setLinkUrl(linkAtCursor()?.getAttribute("href") ?? "");
  };

  const insertLink = () => {
    const url = normalizeLinkUrl(linkUrl ?? "");
    if (!isSafeLinkUrl(url)) {
      setLinkError("Use a web address, an email link, or a path like /faq.");
      return;
    }
    editorRef.current?.focus();
    const selection = document.getSelection();
    if (selection && savedRange.current) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
    if (selection?.isCollapsed) {
      document.execCommand("insertHTML", false, `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`);
    } else {
      document.execCommand("createLink", false, url);
    }
    setLinkUrl(null);
    changed();
  };

  const tools = [
    { label: "Bold", icon: <FaBold size={12} />, on: active.bold, run: () => run("bold") },
    { label: "Italic", icon: <FaItalic size={12} />, on: active.italic, run: () => run("italic") },
    { label: "Underline", icon: <FaUnderline size={12} />, on: active.underline, run: () => run("underline") },
    { label: "Insert link", icon: <FaLink size={12} />, on: active.link, run: openLink },
    ...(active.link
      ? [{ label: "Remove link", icon: <FaUnlink size={12} />, on: false, run: () => run("unlink") }]
      : []),
  ];

  return (
    <div className="rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] focus-within:border-link focus-within:ring-2 focus-within:ring-link/30">
      <div className="flex gap-1 border-b border-[rgb(var(--border-color))] p-1" role="toolbar" aria-label="Formatting">
        {tools.map((tool) => (
          <button
            key={tool.label}
            type="button"
            title={tool.label}
            aria-label={tool.label}
            aria-pressed={tool.on}
            // Keep the text selection when pressing a toolbar button.
            onMouseDown={(e) => e.preventDefault()}
            onClick={tool.run}
            className={`flex h-8 w-8 items-center justify-center rounded ${tool.on ? "bg-olive/25 text-link" : "text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-card))]"}`}
          >
            {tool.icon}
          </button>
        ))}
      </div>

      {linkUrl !== null && (
        <div className="border-b border-[rgb(var(--border-color))] p-2">
          <div className="flex gap-2">
            <input
              autoFocus
              type="text"
              value={linkUrl}
              maxLength={LINK_URL_MAX}
              aria-label="Link address"
              placeholder="https://example.com or /page"
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  insertLink();
                } else if (e.key === "Escape") {
                  e.stopPropagation();
                  setLinkUrl(null);
                }
              }}
              className={`${FIELD} py-1.5`}
            />
            <button type="button" onClick={insertLink} className={`${SECONDARY} py-1.5`}>
              Insert
            </button>
          </div>
          {linkError && <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">{linkError}</p>}
        </div>
      )}

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-labelledby={labelId}
        data-placeholder="What causes it, or what to try"
        onFocus={() => document.execCommand("defaultParagraphSeparator", false, "p")}
        onInput={changed}
        onKeyUp={refresh}
        onMouseUp={refresh}
        onPaste={(e) => {
          // Plain text only, so pasted pages don't bring their styling along.
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        className="min-h-[110px] max-h-[280px] overflow-y-auto px-3.5 py-2.5 text-base sm:text-sm text-[rgb(var(--text-primary))] focus:outline-none [&_a]:text-link [&_a]:underline [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 empty:before:content-[attr(data-placeholder)] empty:before:text-[rgb(var(--text-muted))]"
      />
    </div>
  );
}

/* ---------- Steps ---------- */

interface Step {
  key: number;
  text: string;
}

function StepList({ steps, onChange }: { steps: Step[]; onChange: (steps: Step[]) => void }) {
  const nextKey = useRef(Math.max(0, ...steps.map((s) => s.key)) + 1);
  const inputs = useRef(new Map<number, HTMLInputElement>());
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const newStep = (text = ""): Step => ({ key: nextKey.current++, text });

  useEffect(() => {
    if (focusKey === null) return;
    inputs.current.get(focusKey)?.focus();
    setFocusKey(null);
  }, [focusKey]);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= steps.length) return;
    const next = [...steps];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  const startDrag = useDragReorder(move);

  const insertAfter = (index: number, texts: string[]) => {
    const added = texts.map(newStep);
    onChange([...steps.slice(0, index + 1), ...added, ...steps.slice(index + 1)]);
    setFocusKey(added[added.length - 1].key);
  };

  const remove = (index: number) => {
    // Always leave one row to type into.
    const next = steps.filter((_, i) => i !== index);
    onChange(next.length ? next : [newStep()]);
    if (next.length) setFocusKey(next[Math.max(0, index - 1)].key);
  };

  return (
    <>
      <div className="space-y-2">
        {steps.map((step, i) => (
          <div key={step.key} data-sort-item className="flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={startDrag}
              onKeyDown={(e) => {
                if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                e.preventDefault();
                move(i, i + (e.key === "ArrowUp" ? -1 : 1));
              }}
              aria-label={`Move step ${i + 1}. Drag, or use the up and down arrow keys.`}
              className="flex h-10 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded text-[rgb(var(--text-muted))] hover:text-[rgb(var(--text-primary))] focus:outline-none focus-visible:ring-2 focus-visible:ring-link"
            >
              <FaGripVertical size={13} aria-hidden />
            </button>
            <input
              ref={(el) => {
                if (el) inputs.current.set(step.key, el);
                else inputs.current.delete(step.key);
              }}
              type="text"
              value={step.text}
              aria-label={`Step ${i + 1}`}
              placeholder={`Step ${i + 1}`}
              onChange={(e) =>
                onChange(steps.map((s) => (s.key === step.key ? { ...s, text: e.target.value } : s)))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  insertAfter(i, [""]);
                } else if (e.key === "Backspace" && !step.text && steps.length > 1) {
                  e.preventDefault();
                  remove(i);
                }
              }}
              onPaste={(e) => {
                const lines = splitSteps(e.clipboardData.getData("text/plain"));
                if (lines.length < 2) return;
                e.preventDefault();
                const [first, ...rest] = lines;
                const added = rest.map(newStep);
                onChange([
                  ...steps.slice(0, i),
                  { ...step, text: step.text + first },
                  ...added,
                  ...steps.slice(i + 1),
                ]);
                setFocusKey(added[added.length - 1].key);
              }}
              className={`${FIELD} bg-[rgb(var(--bg-card-alt))]`}
            />
            <button
              type="button"
              onClick={() => remove(i)}
              aria-label={`Delete step ${i + 1}`}
              className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-card-alt))] hover:text-red-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-link"
            >
              <FaTrash size={13} aria-hidden />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => insertAfter(steps.length - 1, [""])}
        className={`${SECONDARY} mt-2 inline-flex items-center gap-2`}
      >
        <FaPlus size={11} aria-hidden />
        Add step
      </button>
    </>
  );
}

/* ---------- The dialog ---------- */

export default function FaqEditor({
  title,
  subtitle,
  submitLabel,
  initialQuestion = "",
  initialAnswer = "",
  onSubmit,
  onClose,
}: {
  title: string;
  subtitle: string;
  submitLabel: string;
  initialQuestion?: string;
  initialAnswer?: string;
  /** Resolve to true once saved, which closes the dialog. */
  onSubmit: (question: string, answerHtml: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const id = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [initial] = useState<AnswerParts>(() =>
    initialAnswer ? parseAnswer(initialAnswer) : EMPTY_ANSWER
  );
  const [question, setQuestion] = useState(initialQuestion);
  const [introHtml, setIntroHtml] = useState(initial.introHtml);
  const [steps, setSteps] = useState<Step[]>(() =>
    (initial.steps.length ? initial.steps : [""]).map((text, key) => ({ key, text }))
  );
  const [numbered, setNumbered] = useState(initial.numbered);
  const [linkUrl, setLinkUrl] = useState(initial.linkUrl);
  const [linkText, setLinkText] = useState(initial.linkText);
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Read during the first render, before focus moves into the dialog.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);

  const answer = composeAnswer({
    introHtml,
    steps: steps.map((s) => s.text),
    numbered,
    linkUrl,
    linkText,
  });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Focused here rather than with autoFocus, so a re-run of this effect puts it back.
    titleRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [opener]);

  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setDirty(true);
    setError("");
  };

  const requestClose = () => (dirty ? setConfirmDiscard(true) : onClose());

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && !e.defaultPrevented) {
      e.preventDefault();
      requestClose();
      return;
    }
    if (e.key !== "Tab") return;
    // Keep keyboard focus inside the dialog.
    const focusable = Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input, [contenteditable="true"]'
      ) ?? []
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return setError("Add a title.");
    if (linkUrl.trim() && !isSafeLinkUrl(normalizeLinkUrl(linkUrl))) {
      return setError("The link must be a web address, an email link, or a path like /faq.");
    }
    if (!answer) return setError("Add an introduction, a step or a link.");
    if (answer.length > ANSWER_MAX) {
      return setError(`The answer is too long. Shorten it by ${answer.length - ANSWER_MAX} characters.`);
    }
    setSaving(true);
    const saved = await onSubmit(question.trim(), answer);
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center modal-scrim sm:items-center sm:p-4"
        onPointerDown={(e) => e.target === e.currentTarget && requestClose()}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          // Clicking blank space keeps focus, and so Escape, inside the dialog.
          tabIndex={-1}
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-subtitle`}
          onKeyDown={onKeyDown}
          className="flex max-h-[92dvh] w-full max-w-xl flex-col focus:outline-none rounded-t-2xl border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] shadow-2xl sm:rounded-2xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[rgb(var(--border-color))] px-5 py-4">
            <div>
              <h2 id={`${id}-title`} className="text-lg font-bold text-[rgb(var(--text-primary))]">
                {title}
              </h2>
              <p id={`${id}-subtitle`} className="mt-0.5 text-sm text-[rgb(var(--text-secondary))]">
                {subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-card-alt))] hover:text-[rgb(var(--text-primary))] focus:outline-none focus-visible:ring-2 focus-visible:ring-link"
            >
              <FaTimes size={16} aria-hidden />
            </button>
          </div>

          <form onSubmit={submit} className="flex min-h-0 flex-col" noValidate>
            <div className="min-h-0 space-y-5 overflow-y-auto px-5 py-4">
              <div>
                <label htmlFor={`${id}-question`} className={LABEL}>
                  Title (required)
                </label>
                <input
                  id={`${id}-question`}
                  ref={titleRef}
                  type="text"
                  value={question}
                  maxLength={QUESTION_MAX}
                  placeholder="Error code or what goes wrong"
                  onChange={(e) => edit(setQuestion)(e.target.value)}
                  className={FIELD}
                />
              </div>

              <div>
                <span id={`${id}-intro`} className={LABEL}>
                  Introduction
                </span>
                <IntroEditor labelId={`${id}-intro`} initialHtml={initial.introHtml} onChange={edit(setIntroHtml)} />
              </div>

              <fieldset>
                <legend className={LABEL}>Steps</legend>
                <p className={`${HINT} mb-2`}>Press Enter for the next step, or paste a list to split it.</p>
                <StepList steps={steps} onChange={edit(setSteps)} />
                <label className="mt-3 flex items-center gap-2 text-sm text-[rgb(var(--text-primary))]">
                  <input
                    type="checkbox"
                    checked={numbered}
                    onChange={(e) => edit(setNumbered)(e.target.checked)}
                    className="h-4 w-4 accent-olive"
                  />
                  Number the steps
                </label>
              </fieldset>

              <p className={`${HINT} rounded-lg bg-[rgb(var(--bg-card-alt))] px-3.5 py-2.5`}>
                Wrap a command or path in <code>`backticks`</code> to give it a copy button.
              </p>

              <div>
                <label htmlFor={`${id}-url`} className={LABEL}>
                  Link URL
                </label>
                <input
                  id={`${id}-url`}
                  type="url"
                  value={linkUrl}
                  maxLength={LINK_URL_MAX}
                  placeholder="https://example.com"
                  onChange={(e) => edit(setLinkUrl)(e.target.value)}
                  className={FIELD}
                />
              </div>
              <div>
                <label htmlFor={`${id}-link-text`} className={LABEL}>
                  Link text
                </label>
                <input
                  id={`${id}-link-text`}
                  type="text"
                  value={linkText}
                  maxLength={200}
                  placeholder="Download fix"
                  onChange={(e) => edit(setLinkText)(e.target.value)}
                  className={FIELD}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[rgb(var(--border-color))] px-5 py-3.5">
              <p className="mr-auto text-xs" role="alert">
                {error ? (
                  <span className="text-red-600 dark:text-red-400">{error}</span>
                ) : answer.length > ANSWER_MAX * 0.8 ? (
                  <span className="text-[rgb(var(--text-secondary))]">
                    {answer.length} / {ANSWER_MAX} characters
                  </span>
                ) : null}
              </p>
              <button type="button" onClick={requestClose} className={SECONDARY}>
                Cancel
              </button>
              <button type="submit" disabled={saving} aria-busy={saving} className={PRIMARY}>
                {saving ? "Saving..." : submitLabel}
              </button>
            </div>
          </form>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmDiscard}
        title="Discard changes?"
        message="What you've typed here will be lost."
        confirmText="Discard"
        cancelText="Keep editing"
        variant="warning"
        onConfirm={onClose}
        onCancel={() => setConfirmDiscard(false)}
      />
    </>
  );
}
