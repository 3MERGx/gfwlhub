import sanitize from "sanitize-html";

const ALLOWED_TAGS = [
  // div is included for contentEditable output
  "p", "br", "div", "strong", "em", "u", "b", "i", "a", "ul", "ol", "li",
  "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "code", "pre",
];

/**
 * Cleans user-authored HTML down to an allow-list of formatting tags.
 * Runs on the server and in the browser. It parses the markup, so nested or
 * malformed input cannot reassemble into a tag the way string replacement can.
 * Use it before any user content reaches innerHTML.
 */
export function sanitizeHtml(html: string): string {
  if (!html || typeof html !== "string") return "";

  return sanitize(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: [
        "href",
        "rel",
        { name: "target", values: ["_blank", "_self", "_parent", "_top"] },
      ],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    parseStyleAttributes: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs:
          attribs.target === "_blank"
            ? { ...attribs, rel: "noopener noreferrer" }
            : attribs,
      }),
    },
  });
}
