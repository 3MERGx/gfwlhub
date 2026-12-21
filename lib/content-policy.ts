/**
 * What may not reach a game page through community submissions: download links,
 * file hosts and mentions of them. Checked when something is submitted and again
 * when a reviewer approves or edits it. Admins manage download links through the
 * game editor, which doesn't use this.
 */

import { getFieldDisplayName } from "@/lib/field-display";
import { findLinks, getLinkError, isLinkField } from "@/lib/link-detection";
import { isNsfwDomainBlocked } from "@/lib/nsfw-blacklist";

/** Fields that only exist to hand out a file. */
const DOWNLOAD_FIELDS: ReadonlySet<string> = new Set([
  "downloadLink",
  "communityAlternativeDownloadLink",
  "fileName",
]);

const FILE_HOSTS = [
  "archive.org",
  "drive.google.com",
  "drive.usercontent.google.com",
  "mega.nz",
  "mega.co.nz",
  "mediafire.com",
  "myabandonware.com",
  "1fichier.com",
  "gofile.io",
  "pixeldrain.com",
  "dropbox.com",
  "dropboxusercontent.com",
  "onedrive.live.com",
  "1drv.ms",
  "wetransfer.com",
  "we.tl",
  "rapidgator.net",
  "krakenfiles.com",
  "thepiratebay.org",
  "1337x.to",
  "fitgirl-repacks.site",
  "steamrip.com",
  "oldgamesdownload.com",
];

/** Saved pages, such as an old wiki article, are fine. */
const ALLOWED_HOSTS: ReadonlySet<string> = new Set(["web.archive.org"]);

const FILE_PATH = /\.(?:exe|msi|zip|rar|7z|iso|bin|dmg|apk|torrent)$/i;

// A space, a dot, or a dot spelled out
const DOT = "\\s*(?:\\.|\\(dot\\)|\\[dot\\]|\\sdot\\s|\\s)\\s*";

/** File hosts written so they aren't a link, e.g. "drive google com". */
const MENTIONS = [
  new RegExp(`\\bdrive${DOT}google${DOT}com\\b`, "gi"),
  new RegExp(`(?<!web${DOT})\\barchive${DOT}org\\b`, "gi"),
  new RegExp(`\\bmega${DOT}(?:co${DOT})?nz\\b`, "gi"),
  /\binternet\s*archive\b/gi,
  /\bmedia\s*fire\b/gi,
  /\bmy\s*abandon\s*ware\b/gi,
  /\b(?:1fichier|gofile|pixeldrain|fitgirl|steamrip|pirate\s*bay)\b/gi,
  /\bmagnet\s+link\b|\btorrent\s+(?:file|link|download)\b|\.torrent\b/gi,
];

function isFileHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (ALLOWED_HOSTS.has(host)) return false;
  return FILE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

/** Whether an address is on, or forwards to, a file host or download site. */
export function isFileHostUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    // Keep the address as written
  }
  return Array.from(decoded.matchAll(/https?:\/\/([a-z0-9.-]+)/gi), (m) => m[1]).some(
    isFileHost
  );
}

/** Why a link can't be published, or null. */
function getUrlError(label: string, value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return `${label} must be a full web address.`;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return `${label} must start with https://.`;
  }

  // Includes any address carried inside this one, as redirect links do
  if (isFileHostUrl(url.href)) {
    return `${label} can't point to a file host or download site.`;
  }
  if (FILE_PATH.test(url.pathname)) {
    return `${label} can't point to a file.`;
  }
  const blocked = isNsfwDomainBlocked(value);
  return blocked.isBlocked ? (blocked.reason ?? `${label} isn't allowed.`) : null;
}

function findMentions(value: unknown): string[] {
  const items = Array.isArray(value) ? value : [value];
  return items.flatMap((item) =>
    typeof item === "string"
      ? MENTIONS.flatMap((pattern) =>
          (item.match(pattern) ?? []).map((m) => m.toLowerCase())
        )
      : []
  );
}

const isEmpty = (value: unknown) =>
  value === null ||
  value === undefined ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

/**
 * The error to show for one proposed field value, or null. Clearing a field and
 * keeping what's already saved are always allowed.
 */
export function getContentError(
  field: string,
  value: unknown,
  currentValue?: unknown
): string | null {
  if (isEmpty(value)) return null;
  if (JSON.stringify(value) === JSON.stringify(currentValue)) return null;

  const label = getFieldDisplayName(field);
  if (DOWNLOAD_FIELDS.has(field)) {
    return `${label}: downloads aren't accepted. Link the community's website or Discord instead.`;
  }

  if (isLinkField(field)) {
    if (typeof value !== "string") return `${label} must be a web address.`;
    // Covers served by this site are paths, not full addresses
    if (field === "imageUrl" && /^\/(?!\/)/.test(value)) return null;
    return getUrlError(label, value.trim());
  }

  const linkError = getLinkError(label, value, currentValue);
  if (linkError) return linkError;

  const existing = new Set(findMentions(currentValue));
  const added = findMentions(value).find((mention) => !existing.has(mention));
  return added
    ? `${label} can't point people to download sites. Remove "${added}" and try again.`
    : null;
}

/**
 * The error for formatted text such as a FAQ answer, or null. Ordinary links are
 * fine here; download sites, files and mentions of download sites are not.
 */
export function getRichTextError(label: string, html: string): string | null {
  const text = html
    // Block tags separate words; inline ones may sit inside an address
    .replace(/<\/?(?:p|br|div|li|ul|ol|h[1-6]|blockquote|pre)\b[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&");
  const targets = Array.from(html.matchAll(/href="([^"]*)"/gi), (m) =>
    m[1].replace(/&amp;/g, "&")
  );

  for (const link of [...targets, ...findLinks(text)]) {
    if (/^magnet:/i.test(link)) return `${label} can't contain torrent links.`;
    // Email links and links within this site have nothing to download
    if (/^(?:mailto:|#|\/(?!\/))/i.test(link)) continue;
    const url = /^[a-z]+:\/\//i.test(link) ? link : `https://${link.replace(/^\/\//, "")}`;
    const error = getUrlError(label, url);
    if (error) return `${error} Remove "${link.slice(0, 80)}" and try again.`;
  }

  const mention = findMentions(text)[0];
  return mention
    ? `${label} can't point people to download sites. Remove "${mention}" and try again.`
    : null;
}
