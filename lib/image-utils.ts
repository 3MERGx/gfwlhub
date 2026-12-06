/**
 * Utility functions for handling images, especially OAuth provider avatars
 * and external cover art hosts that block or rate-limit certain clients.
 */

/**
 * Get the appropriate image URL for avatars
 * Returns the URL as-is since OAuth provider domains are configured in next.config.js
 * and we're using unoptimized images which bypass Next.js optimization
 */
export function getAvatarUrl(avatar: string | null): string | null {
  // OAuth provider images are configured in next.config.js remotePatterns
  // and we use unoptimized prop, so we can use them directly
  return avatar;
}

/**
 * Cloudflare often blocks Node/Vercel fetches (and sometimes the thumbnails
 * host entirely). images.pcgamingwiki.com serves the same file for browsers.
 */
export function rewritePcGamingWikiImageUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.toLowerCase() !== "thumbnails.pcgamingwiki.com") {
      return rawUrl;
    }

    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length < 3) return rawUrl;

    const last = parts[parts.length - 1];
    if (/^\d+px-/i.test(last)) {
      return `https://images.pcgamingwiki.com/${parts.slice(0, -1).join("/")}`;
    }

    return `https://images.pcgamingwiki.com${parsed.pathname}`;
  } catch {
    return rawUrl;
  }
}

/**
 * Wikimedia rejects hotlinked thumbs that are not a standard step width
 * (https://w.wiki/GHai). Direct 220px requests now 400.
 */
const WIKIMEDIA_THUMB_STEPS = [
  20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840,
] as const;

function isWikimediaHost(host: string): boolean {
  return host.endsWith("wikimedia.org") || host.endsWith("wikipedia.org");
}

function wikimediaThumbPathMatch(
  pathname: string
): { prefix: string; width: number; filename: string } | null {
  const match = pathname.match(/^(.*\/thumb\/.+\/)(\d+)px-(.+)$/i);
  if (!match) return null;
  return {
    prefix: match[1],
    width: parseInt(match[2], 10),
    filename: match[3],
  };
}

/**
 * Snap a Wikimedia thumb URL to the nearest allowed width (round up).
 */
export function rewriteWikimediaThumbToStandardSize(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (!isWikimediaHost(parsed.hostname.toLowerCase())) return rawUrl;

    const thumb = wikimediaThumbPathMatch(parsed.pathname);
    if (!thumb || Number.isNaN(thumb.width)) return rawUrl;
    if ((WIKIMEDIA_THUMB_STEPS as readonly number[]).includes(thumb.width)) {
      return rawUrl;
    }

    const stepped =
      WIKIMEDIA_THUMB_STEPS.find((size) => size >= thumb.width) ??
      WIKIMEDIA_THUMB_STEPS[WIKIMEDIA_THUMB_STEPS.length - 1];
    parsed.pathname = `${thumb.prefix}${stepped}px-${thumb.filename}`;
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Wikimedia sometimes rejects sized thumb paths. Fall back to the original file.
 * Example:
 * /wikipedia/en/thumb/7/76/Foo.jpg/220px-Foo.jpg → /wikipedia/en/7/76/Foo.jpg
 */
export function rewriteWikimediaThumbUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (!isWikimediaHost(host)) {
      return rawUrl;
    }

    const match = parsed.pathname.match(
      /^(\/wikipedia\/[^/]+)\/thumb\/([^/]+\/[^/]+\/[^/]+)\/\d+px-.+$/i
    );
    if (!match) return rawUrl;

    parsed.pathname = `${match[1]}/${match[2]}`;
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Domains that should be fetched through /api/image-proxy from the browser.
 * Prefer browser-direct loading for hosts that block datacenter IPs (e.g. PCGamingWiki).
 */
export const IMAGE_PROXY_DOMAINS = [
  "upload.wikimedia.org",
  "thumb.wikimedia.org",
  "wikimedia.org",
] as const;

export function shouldProxyImageUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return IMAGE_PROXY_DOMAINS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`)
    );
  } catch {
    return false;
  }
}

/**
 * Normalize cover URLs for display (rewrite fragile CDN paths).
 */
export function normalizeCoverImageUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return rawUrl;
  if (!rawUrl.startsWith("http")) return rawUrl;

  let url = rewritePcGamingWikiImageUrl(rawUrl);
  url = rewriteWikimediaThumbToStandardSize(url);
  return url;
}

/**
 * Candidate URLs to try when server-side proxying (original first, then rewrites).
 */
export function expandImageUrlCandidates(rawUrl: string): string[] {
  const candidates = [rawUrl];
  const pcgw = rewritePcGamingWikiImageUrl(rawUrl);
  if (pcgw !== rawUrl) candidates.push(pcgw);
  const wikiSized = rewriteWikimediaThumbToStandardSize(rawUrl);
  if (wikiSized !== rawUrl) candidates.push(wikiSized);
  const wikiOriginal = rewriteWikimediaThumbUrl(rawUrl);
  if (wikiOriginal !== rawUrl) candidates.push(wikiOriginal);
  return [...new Set(candidates)];
}

export function looksLikeDirectImageUrl(rawUrl: string): boolean {
  try {
    return /\.(jpe?g|png|gif|webp|avif)(\?|$)/i.test(new URL(rawUrl).pathname);
  } catch {
    return false;
  }
}

export function extractOgImageFromHtml(html: string): string | null {
  const patterns = [
    /property=["']og:image["'][^>]*content=["']([^"']+)["']/i,
    /content=["']([^"']+)["'][^>]*property=["']og:image["']/i,
    /name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i,
    /content=["']([^"']+)["'][^>]*name=["']twitter:image["']/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    const value = match?.[1]?.trim();
    if (!value) continue;
    try {
      const og = new URL(value);
      if (og.protocol === "http:" || og.protocol === "https:") {
        return og.toString();
      }
    } catch {
      // ignore invalid og:image URLs
    }
  }
  return null;
}

export function wikimediaFilenameFromUrl(rawUrl: string): string | null {
  try {
    const path = decodeURIComponent(new URL(rawUrl).pathname);
    const thumb = path.match(/\/thumb\/[^/]+\/[^/]+\/([^/]+)\/\d+px-/i);
    if (thumb?.[1]) return thumb[1];
    const original = path.match(/\/wikipedia\/[^/]+\/[^/]+\/[^/]+\/([^/]+)$/i);
    if (original?.[1]) return original[1];
    return null;
  } catch {
    return null;
  }
}

/** Cover art frame on catalog and game detail pages (width / height). */
export const COVER_ASPECT_RATIO = 3 / 4;
/** Accept 2:3 through slightly wider than 3:4 without a warning. */
export const COVER_ASPECT_MIN = 2 / 3;
export const COVER_ASPECT_MAX = 0.82;

export function getCoverAspectWarning(
  width: number,
  height: number
): string | null {
  if (!width || !height) return null;
  const ratio = width / height;
  if (ratio >= COVER_ASPECT_MIN && ratio <= COVER_ASPECT_MAX) {
    return null;
  }
  const shape =
    ratio >= 0.95 && ratio <= 1.05
      ? "square"
      : ratio > 1
        ? "landscape"
        : "not 3:4 portrait";
  return `This image is ${width}×${height} (${shape}). Cover art displays in a 3:4 portrait frame (e.g. 600×800), so this won't fill the slot. You can still submit it.`;
}

export function isBlockedFetchHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  if (
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return true;
  }
  if (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) {
    return true;
  }
  return false;
}
