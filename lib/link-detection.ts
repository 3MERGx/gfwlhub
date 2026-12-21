/**
 * Keeps links out of submission fields that are meant for plain text.
 * Shared by the forms and the APIs so both refuse the same things.
 */

/** Fields whose value is supposed to be a link. */
const LINK_FIELDS: ReadonlySet<string> = new Set([
  "imageUrl",
  "discordLink",
  "redditLink",
  "wikiLink",
  "steamDBLink",
  "purchaseLink",
  "gogDreamlistLink",
  "downloadLink",
  "virusTotalUrl",
  "communityAlternativeUrl",
  "communityAlternativeDownloadLink",
]);

export function isLinkField(field: string): boolean {
  return LINK_FIELDS.has(field);
}

// Endings that are a domain even with nothing after them. Lowercase only, so
// "ASP.NET" or a missing space after a full stop isn't taken for a link.
const BARE_TLDS =
  "com|net|org|edu|gov|info|biz|io|gg|co|me|ly|cc|tv|ru|cn|uk|de|fr|nl|pl|br|jp|kr|ua|au|ca|eu|nz|mx|za|hk|tw|xyz|top|site|online|club|app|dev|link|page|shop|store|live|wiki|games";
// Followed by a path, these count too.
const PATH_TLDS = `${BARE_TLDS}|to|in|is|it|at|be|am|es|se|no|fi|cz|tr|ch|us|gl|gd|pw|tk|fm|icu|space|fun`;

const HOST = "(?:[a-z0-9-]+\\.)+";
const LINK_PATTERNS = [
  /(?:\b(?:h(?:tt|xx)ps?|ftp):\/\/|\bmagnet:\?)[^\s<>"']+/gi,
  new RegExp(`\\bwww\\.${HOST}[a-z]{2,}[^\\s<>"']*`, "gi"),
  new RegExp(`${HOST}(?:${PATH_TLDS.toUpperCase()}|${PATH_TLDS})\\/[^\\s<>"']*`, "g"),
  new RegExp(`${HOST}(?:${BARE_TLDS})(?![a-z0-9-]|\\.[a-z0-9])`, "g"),
  /\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\/[^\s<>"']*/g,
];

/** Every link-like piece of a text or list value, lowercased. */
export function findLinks(value: unknown): string[] {
  const items = Array.isArray(value) ? value : [value];
  return items.flatMap((item) => {
    if (typeof item !== "string") return [];
    // "example[.]com" is still a link
    const text = item.replace(/[[({]\.[\])}]/g, ".");
    return LINK_PATTERNS.flatMap((pattern) =>
      (text.match(pattern) ?? []).map((link) =>
        link.replace(/[.,;:!?)\]]+$/, "").toLowerCase()
      )
    );
  });
}

/**
 * The error to show when a submission adds a link to a plain-text field, or
 * null. Links already in the saved value may stay, so a game whose
 * instructions mention one can still be corrected.
 */
export function getLinkError(
  label: string,
  value: unknown,
  currentValue?: unknown
): string | null {
  const existing = new Set(findLinks(currentValue));
  const added = findLinks(value).find((link) => !existing.has(link));
  return added
    ? `${label} can't contain links. Remove "${added.slice(0, 80)}" and try again.`
    : null;
}
