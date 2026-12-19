/**
 * Converts between the FAQ form's fields and the HTML stored as an answer.
 * Uses the DOM, so call it in the browser only.
 */
import { sanitizeHtml } from "@/lib/sanitize-html";

export interface AnswerParts {
  introHtml: string;
  steps: string[];
  numbered: boolean;
  linkUrl: string;
  linkText: string;
}

export const EMPTY_ANSWER: AnswerParts = {
  introHtml: "",
  steps: [],
  numbered: false,
  linkUrl: "",
  linkText: "",
};

const BLOCK_TAGS = new Set(["P", "UL", "OL", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE"]);
const CODE_SPAN = /`([^`]+)`/g;

/** Allow http, https, mailto, and relative paths; block javascript:, data:, etc. */
export function isSafeLinkUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return false;
  if (/^(https?:\/\/|mailto:)/.test(trimmed)) return true;
  if (trimmed.startsWith("//")) return false;
  return trimmed.startsWith("/") || trimmed.startsWith("#") || !trimmed.includes(":");
}

/** "example.com/page" means a website, not a page on this one. */
export function normalizeLinkUrl(url: string): string {
  const trimmed = url.trim();
  return /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(trimmed) ? `https://${trimmed}` : trimmed;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const withCode = (text: string) => escapeHtml(text).replace(CODE_SPAN, "<code>$1</code>");

function parse(html: string): HTMLElement {
  return new DOMParser().parseFromString(html, "text/html").body;
}

const isBlank = (node: Node) => node.nodeType === Node.TEXT_NODE && !node.textContent?.trim();

/** The last element, unless there is loose text after it. */
function trailingElement(body: HTMLElement): HTMLElement | null {
  let node = body.lastChild;
  while (node && (isBlank(node) || node.nodeName === "BR")) node = node.previousSibling;
  return node instanceof HTMLElement ? node : null;
}

/** Turn `backticks` typed in the introduction into code. */
function convertBackticks(root: HTMLElement) {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);

  for (const text of texts) {
    if (text.parentElement?.closest("code, pre")) continue;
    const parts = text.data.split(CODE_SPAN);
    if (parts.length === 1) continue;
    text.replaceWith(
      ...parts.map((part, i) => {
        if (i % 2 === 0) return part;
        const code = root.ownerDocument.createElement("code");
        code.textContent = part;
        return code;
      })
    );
  }
}

/** Editors produce <div>s and loose text; answers are stored as paragraphs. */
function composeIntro(html: string): string {
  const body = parse(html);
  const doc = body.ownerDocument;

  body.querySelectorAll("div").forEach((div) => {
    const paragraph = doc.createElement("p");
    paragraph.append(...div.childNodes);
    div.replaceWith(paragraph);
  });
  convertBackticks(body);

  const out = doc.createElement("div");
  let loose: HTMLParagraphElement | null = null;
  for (const node of Array.from(body.childNodes)) {
    if (node instanceof Element && BLOCK_TAGS.has(node.tagName)) {
      loose = null;
      out.append(node);
    } else if (loose || !isBlank(node)) {
      if (!loose) out.append((loose = doc.createElement("p")));
      loose.append(node);
    }
  }

  out.querySelectorAll("p").forEach((p) => {
    if (!p.textContent?.trim()) p.remove();
  });
  return out.innerHTML;
}

export function composeAnswer({ introHtml, steps, numbered, linkUrl, linkText }: AnswerParts): string {
  let html = composeIntro(introHtml);

  const items = steps.map((step) => step.trim()).filter(Boolean);
  if (items.length > 0) {
    const tag = numbered ? "ol" : "ul";
    html += `<${tag}>${items.map((step) => `<li>${withCode(step)}</li>`).join("")}</${tag}>`;
  }

  const url = normalizeLinkUrl(linkUrl);
  if (url) {
    html += `<p><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(linkText.trim() || url)}</a></p>`;
  }

  return sanitizeHtml(html);
}

const onlyText = (element: Element) =>
  Array.from(element.childNodes).every((node) => node.nodeType === Node.TEXT_NODE);

/** A step that can be edited as plain text without losing anything. */
const isPlainStep = (item: Element) =>
  item.tagName === "LI" &&
  Array.from(item.childNodes).every(
    (node) =>
      node.nodeType === Node.TEXT_NODE ||
      (node instanceof Element && node.tagName === "CODE" && onlyText(node))
  );

/**
 * Splits a stored answer into form fields. A closing list or link moves into
 * its own field only when that loses nothing; otherwise it stays, formatting
 * and all, in the introduction.
 */
export function parseAnswer(answer: string): AnswerParts {
  const html = /<[^>]+>/.test(answer) ? answer : answer.replace(/\n/g, "<br>");
  const body = parse(sanitizeHtml(html));
  const parts: AnswerParts = { ...EMPTY_ANSWER, steps: [] };

  const last = trailingElement(body);
  const link =
    last?.tagName === "P" && last.children.length === 1 && last.firstElementChild?.tagName === "A"
      ? last.firstElementChild
      : null;
  if (
    last &&
    link &&
    onlyText(link) &&
    last.textContent?.trim() === link.textContent?.trim() &&
    link.getAttribute("href")
  ) {
    parts.linkUrl = link.getAttribute("href")!;
    parts.linkText = link.textContent?.trim() ?? "";
    last.remove();
  }

  const list = trailingElement(body);
  if (
    list &&
    (list.tagName === "UL" || list.tagName === "OL") &&
    list.children.length > 0 &&
    Array.from(list.children).every(isPlainStep)
  ) {
    parts.numbered = list.tagName === "OL";
    parts.steps = Array.from(list.children).map((item) =>
      Array.from(item.childNodes)
        .map((node) => (node.nodeName === "CODE" ? `\`${node.textContent}\`` : node.textContent))
        .join("")
        .trim()
    );
    list.remove();
  }

  parts.introHtml = body.innerHTML.trim();
  return parts;
}

/** Splits pasted text into steps, dropping bullets and numbering. */
export function splitSteps(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•→])\s+/, "").trim())
    .filter(Boolean);
}
