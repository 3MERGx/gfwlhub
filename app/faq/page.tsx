"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useDebounce } from "@/hooks/useDebounce";
import { useToast } from "@/components/ui/toast-context";
import Accordion from "@/components/Accordion";
import RowMenu from "@/components/RowMenu";
import FaqEditor from "@/components/faq/FaqEditor";
import RecentlyDeleted, { DeletedFaq } from "@/components/faq/RecentlyDeleted";
import { safeLog } from "@/lib/security";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { useCSRF } from "@/hooks/useCSRF";
import { usePusherChannel } from "@/hooks/usePusherChannel";
import { PUSHER_EVENTS } from "@/lib/pusher-client";
import {
  FaArrowDown,
  FaArrowUp,
  FaAngleDoubleUp,
  FaEdit,
  FaGripVertical,
  FaLink,
  FaPlus,
  FaSearch,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import { useListMotion } from "@/hooks/useListMotion";
import { useDragReorder } from "@/hooks/useDragReorder";
import { collapseRow } from "@/lib/motion";

const REORDER_SAVE_DEBOUNCE_MS = 400;

interface FAQ {
  _id: string;
  question: string;
  answer: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

type Editor = { mode: "add" } | { mode: "submit" } | { mode: "edit"; faq: FAQ };

/** Sanitized answer HTML, with a copy button after each piece of code. */
function answerHtml(answer: string) {
  // Plain-text answers keep their line breaks.
  const html = /<[^>]+>/.test(answer) ? answer : answer.replace(/\n/g, "<br>");
  return sanitizeHtml(html).replace(
    /<code>([^<]*)<\/code>/g,
    '<code class="rounded bg-[rgb(var(--bg-card-alt))] px-1.5 py-0.5 font-mono text-sm break-all">$1</code><button type="button" data-copy class="ml-1 rounded border border-[rgb(var(--border-color))] px-1.5 text-xs text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]">Copy</button>'
  );
}

export default function FAQPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const { showToast } = useToast();
  const { csrfToken } = useCSRF();
  const isAdmin = session?.user?.role === "admin";

  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const listRef = useListMotion();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [deletedFaqs, setDeletedFaqs] = useState<DeletedFaq[]>([]);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const saveOrderTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedFromLink = useRef(false);

  const fetchFAQs = useCallback(async () => {
    try {
      const response = await fetch(`/api/faqs?_t=${Date.now()}`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`FAQs request failed: ${response.status}`);
      setFaqs(await response.json());
      setLoadError(false);
    } catch (error) {
      safeLog.error("Error fetching FAQs:", error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFAQs();
    window.addEventListener("focus", fetchFAQs);
    return () => window.removeEventListener("focus", fetchFAQs);
  }, [fetchFAQs, session]);

  const fetchDeleted = useCallback(async () => {
    try {
      const response = await fetch("/api/faqs/deleted", { cache: "no-store" });
      if (response.ok) setDeletedFaqs(await response.json());
    } catch (error) {
      safeLog.error("Error fetching deleted FAQs:", error);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) fetchDeleted();
    else setDeletedFaqs([]);
  }, [isAdmin, fetchDeleted]);

  usePusherChannel(PUSHER_EVENTS.FAQ_UPDATED, () => {
    fetchFAQs();
    if (isAdmin) fetchDeleted();
  });

  useEffect(() => {
    return () => {
      if (saveOrderTimeoutRef.current) clearTimeout(saveOrderTimeoutRef.current);
    };
  }, []);

  // A link to /faq#faq-<id> opens that question.
  useEffect(() => {
    if (openedFromLink.current || faqs.length === 0) return;
    openedFromLink.current = true;
    const id = window.location.hash.match(/^#faq-([a-f0-9]{24})$/i)?.[1];
    if (!id || !faqs.some((faq) => faq._id === id)) return;
    setOpenIds(new Set([id]));
    requestAnimationFrame(() =>
      document.getElementById(`faq-${id}`)?.scrollIntoView({ block: "start" })
    );
  }, [faqs]);

  const setOpen = (id: string, open: boolean) =>
    setOpenIds((previous) => {
      const next = new Set(previous);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });

  /** Sends a change to the server. Resolves true when it was accepted. */
  const send = async (
    url: string,
    method: "POST" | "PUT" | "PATCH" | "DELETE",
    body: unknown,
    failure: string
  ) => {
    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken || "",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (response.ok) return true;
      const error = await response.json().catch(() => ({}));
      showToast(error.error || failure, 3000, "error");
    } catch (error) {
      safeLog.error(failure, error);
      showToast(failure, 3000, "error");
    }
    return false;
  };

  const saveEditor = async (question: string, answer: string) => {
    if (!editor) return false;

    if (editor.mode === "submit") {
      const ok = await send("/api/faq-submissions", "POST", { question, answer }, "Failed to submit FAQ");
      if (ok) showToast("FAQ submitted for review. Thank you!", 4000, "success");
      return ok;
    }

    const ok =
      editor.mode === "add"
        ? await send(
            "/api/faqs",
            "POST",
            { question, answer, order: Math.max(0, ...faqs.map((f) => f.order)) + 1 },
            "Failed to create FAQ"
          )
        : await send("/api/faqs", "PUT", { id: editor.faq._id, question, answer }, "Failed to update FAQ");
    if (ok) {
      await fetchFAQs();
      showToast(editor.mode === "add" ? "FAQ added" : "FAQ updated", 2500, "success");
    }
    return ok;
  };

  const restoreFaq = async (id: string) => {
    if (!(await send("/api/faqs/restore", "POST", { id }, "Failed to restore FAQ"))) return;
    await Promise.all([fetchFAQs(), fetchDeleted()]);
    showToast("FAQ restored", 2500, "success");
  };

  const deleteFaq = async (id: string) => {
    if (!(await send(`/api/faqs?id=${id}`, "DELETE", null, "Failed to delete FAQ"))) return;
    const row = await collapseRow(id);
    await fetchFAQs();
    row.restoreIfStillThere();
    fetchDeleted();
    showToast("FAQ deleted", 8000, "success", { label: "Undo", onClick: () => restoreFaq(id) });
  };

  const saveOrder = async (ordered: FAQ[]) => {
    setIsSavingOrder(true);
    const ok = await send(
      "/api/faqs/reorder",
      "PATCH",
      { faqs: ordered.map((faq) => ({ id: faq._id, order: faq.order })) },
      "Failed to save order"
    );
    if (ok) showToast("Order saved", 2000, "success");
    else await fetchFAQs(); // Put the list back the way the server has it
    setIsSavingOrder(false);
  };

  const move = (from: number, to: number) => {
    if (isSavingOrder || from === to || to < 0 || to >= faqs.length) return;
    const next = [...faqs];
    next.splice(to, 0, ...next.splice(from, 1));
    const ordered = next.map((faq, i) => ({ ...faq, order: i + 1 }));
    setFaqs(ordered);
    // Several quick moves are saved once.
    if (saveOrderTimeoutRef.current) clearTimeout(saveOrderTimeoutRef.current);
    saveOrderTimeoutRef.current = setTimeout(() => saveOrder(ordered), REORDER_SAVE_DEBOUNCE_MS);
  };
  const startDrag = useDragReorder(move);

  const openSubmit = () => {
    if (session) setEditor({ mode: "submit" });
    else router.push("/auth/signin?callbackUrl=" + encodeURIComponent("/faq"));
  };

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(done, 2000, "success");
    } catch {
      showToast("Couldn't copy. Select the text and copy it instead.", 3000, "error");
    }
  };

  const onAnswerClick = (e: React.MouseEvent) => {
    const button = (e.target as HTMLElement).closest("[data-copy]");
    const code = button?.previousElementSibling?.textContent;
    if (code) copy(code, "Copied");
  };

  const isSearching = searchQuery.trim().length > 0;
  const filteredFaqs = useMemo(() => {
    const query = debouncedSearchQuery.trim().toLowerCase();
    if (!query) return faqs;
    return faqs.filter(
      (faq) =>
        faq.question.toLowerCase().includes(query) ||
        faq.answer.replace(/<[^>]+>/g, "").toLowerCase().includes(query)
    );
  }, [faqs, debouncedSearchQuery]);
  // Positions only mean something while the whole list is showing.
  const canReorder = !isSearching && filteredFaqs.length === faqs.length && !isSavingOrder;

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="h-9 w-3/4 bg-[rgb(var(--bg-card))] rounded animate-pulse mb-6" />
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 bg-[rgb(var(--bg-card))] rounded-xl animate-pulse" aria-hidden />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="container mx-auto px-3 sm:px-4 py-6 sm:py-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h1 className="text-2xl sm:text-3xl font-bold text-[rgb(var(--text-primary))]">
              Frequently Asked Questions
            </h1>
            <button
              type="button"
              onClick={isAdmin ? () => setEditor({ mode: "add" }) : openSubmit}
              className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 bg-olive hover:bg-olive-hover text-white rounded-lg text-sm font-medium"
            >
              <FaPlus size={13} aria-hidden />
              {isAdmin ? "Add FAQ" : "Submit FAQ"}
            </button>
          </div>

          <div className="relative mb-3">
            <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[rgb(var(--text-muted))]" size={16} aria-hidden />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search FAQs..."
              className="w-full h-11 pl-10 pr-11 bg-[rgb(var(--bg-card))] text-[rgb(var(--text-primary))] rounded-lg border border-[rgb(var(--border-color))] focus:border-link focus:outline-none focus:ring-2 focus:ring-link/20"
              aria-label="Search FAQs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-1 top-1/2 transform -translate-y-1/2 p-3 text-[rgb(var(--text-muted))] hover:text-[rgb(var(--text-primary))]"
                aria-label="Clear search"
              >
                <FaTimes size={14} aria-hidden />
              </button>
            )}
          </div>

          <p className="mb-3 text-sm text-[rgb(var(--text-secondary))]" aria-live="polite">
            {debouncedSearchQuery.trim()
              ? `${filteredFaqs.length} of ${faqs.length} questions`
              : `${faqs.length} ${faqs.length === 1 ? "question" : "questions"}`}
            {isAdmin &&
              (isSearching
                ? ". Clear the search to reorder."
                : ". Drag a handle to reorder.")}
          </p>

          <div ref={listRef} className="flex flex-col gap-2">
            {loadError && faqs.length === 0 ? (
              <div className="text-center py-12 text-[rgb(var(--text-secondary))]" role="alert">
                <p>The FAQs didn&apos;t load.</p>
                <button type="button" onClick={() => fetchFAQs()} className="mt-3 rounded px-2 py-1 text-sm font-medium text-link hover:underline">
                  Try again
                </button>
              </div>
            ) : filteredFaqs.length === 0 ? (
              <div className="text-center py-12 text-[rgb(var(--text-secondary))]">
                <p>
                  {debouncedSearchQuery.trim()
                    ? `No FAQs found matching "${debouncedSearchQuery}"`
                    : "No FAQs yet."}
                </p>
                {debouncedSearchQuery.trim() && (
                  <button type="button" onClick={() => setSearchQuery("")} className="mt-3 rounded px-2 py-1 text-sm font-medium text-link hover:underline">
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              filteredFaqs.map((faq) => {
                const index = faqs.findIndex((f) => f._id === faq._id);
                return (
                  <div
                    key={faq._id}
                    id={`faq-${faq._id}`}
                    data-flip={faq._id}
                    data-sort-item
                    className="scroll-mt-20"
                  >
                    <Accordion
                      card
                      contentId={`faq-answer-${faq._id}`}
                      title={faq.question}
                      open={openIds.has(faq._id)}
                      onOpenChange={(open) => setOpen(faq._id, open)}
                      content={
                        <>
                          <div
                            onClick={onAnswerClick}
                            className="[&_a]:text-link [&_a]:underline [&_a]:underline-offset-2 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:mb-3 [&_ol]:mb-3"
                            dangerouslySetInnerHTML={{ __html: answerHtml(faq.answer) }}
                          />
                          <button
                            type="button"
                            onClick={() => copy(`${window.location.origin}/faq#faq-${faq._id}`, "Link copied")}
                            className="mt-3 inline-flex min-h-[32px] items-center gap-2 text-xs text-[rgb(var(--text-secondary))] hover:text-link"
                          >
                            <FaLink size={11} aria-hidden />
                            Copy link to this answer
                          </button>
                        </>
                      }
                      leading={
                        isAdmin ? (
                          <button
                            type="button"
                            data-handle={faq._id}
                            disabled={!canReorder}
                            onPointerDown={startDrag}
                            onKeyDown={(e) => {
                              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                              e.preventDefault();
                              move(index, index + (e.key === "ArrowUp" ? -1 : 1));
                              // Moving the row can drop focus; give it back.
                              requestAnimationFrame(() =>
                                document.querySelector<HTMLElement>(`[data-handle="${faq._id}"]`)?.focus()
                              );
                            }}
                            aria-label={`Reorder "${faq.question}". Drag, or use the up and down arrow keys.`}
                            title={isSearching ? "Clear the search to reorder" : "Drag to reorder"}
                            className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-[rgb(var(--text-muted))] hover:text-[rgb(var(--text-primary))] focus:outline-none focus-visible:ring-2 focus-visible:ring-link disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <FaGripVertical size={14} aria-hidden />
                          </button>
                        ) : undefined
                      }
                      actions={
                        isAdmin ? (
                          <RowMenu
                            label={`Actions for "${faq.question}"`}
                            items={[
                              { label: "Edit", icon: <FaEdit size={13} />, onSelect: () => setEditor({ mode: "edit", faq }) },
                              { label: "Move to top", icon: <FaAngleDoubleUp size={13} />, divider: true, disabled: !canReorder || index === 0, onSelect: () => move(index, 0) },
                              { label: "Move up", icon: <FaArrowUp size={13} />, disabled: !canReorder || index === 0, onSelect: () => move(index, index - 1) },
                              { label: "Move down", icon: <FaArrowDown size={13} />, disabled: !canReorder || index === faqs.length - 1, onSelect: () => move(index, index + 1) },
                              { label: "Hold to delete", icon: <FaTrash size={13} />, divider: true, danger: true, hold: true, onSelect: () => deleteFaq(faq._id) },
                            ]}
                          />
                        ) : undefined
                      }
                    />
                  </div>
                );
              })
            )}
          </div>

          {isAdmin && <RecentlyDeleted faqs={deletedFaqs} onRestore={restoreFaq} />}
        </div>
      </div>

      {editor && (
        <FaqEditor
          key={editor.mode === "edit" ? editor.faq._id : editor.mode}
          title={editor.mode === "edit" ? "Edit FAQ" : editor.mode === "add" ? "Add FAQ" : "Submit a FAQ"}
          subtitle={
            editor.mode === "submit"
              ? "A reviewer checks it before it appears on the FAQ page."
              : "Shown on the FAQ page as soon as you save."
          }
          submitLabel={editor.mode === "edit" ? "Save changes" : editor.mode === "add" ? "Add FAQ" : "Submit for review"}
          initialQuestion={editor.mode === "edit" ? editor.faq.question : ""}
          initialAnswer={editor.mode === "edit" ? editor.faq.answer : ""}
          onSubmit={saveEditor}
          onClose={() => setEditor(null)}
        />
      )}
    </>
  );
}
