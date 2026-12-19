import { sanitizeString } from "@/lib/security";
import { getUrlValidationError } from "@/lib/url-validation";
import { isDirectDownloadLink, isNsfwDomainBlocked } from "@/lib/nsfw-blacklist";
import { validateDownloadLinkMatchesVirusTotalGui } from "@/lib/virustotal-download-consistency";

/** Validation for game details an admin writes directly, without a review. */

export type GameFieldValue = string | string[] | boolean;

const TEXT_FIELDS: Record<string, number> = {
  title: 500,
  description: 5000,
  releaseDate: 100,
  developer: 200,
  publisher: 200,
  activationNotes: 2000,
  additionalDRM: 500,
  communityAlternativeName: 200,
  remasteredName: 200,
  remasteredPlatform: 100,
  fileName: 200,
};

const URL_FIELDS = [
  "imageUrl",
  "discordLink",
  "redditLink",
  "wikiLink",
  "steamDBLink",
  "downloadLink",
  "purchaseLink",
  "gogDreamlistLink",
  "virusTotalUrl",
  "communityAlternativeUrl",
  "communityAlternativeDownloadLink",
  "communityAlternativeVirusTotalUrl",
];

const DOWNLOAD_FIELDS = ["downloadLink", "communityAlternativeDownloadLink"];

const LIST_FIELDS: Record<string, number> = {
  genres: 100,
  platforms: 100,
  instructions: 1000,
  knownIssues: 1000,
  communityTips: 1000,
};

const CHOICES: Record<string, string[]> = {
  activationType: ["Legacy (5x5)", "Legacy (Per-Title)", "SSA"],
  status: ["supported", "testing", "unsupported"],
  playabilityStatus: [
    "",
    "playable",
    "unplayable",
    "community_alternative",
    "remastered_available",
  ],
};

function urlError(field: string, value: string): string | null {
  // Some covers are files served by this site.
  if (field === "imageUrl" && /^\/(?!\/)/.test(value)) return null;
  try {
    const { protocol } = new URL(value);
    if (protocol !== "https:" && protocol !== "http:") {
      return "Links must start with http:// or https://";
    }
  } catch {
    return `${field} must be a valid URL`;
  }
  const domainError = getUrlValidationError(field, value);
  if (domainError) return domainError;
  const blocked = isNsfwDomainBlocked(value);
  if (blocked.isBlocked) return blocked.reason || "This URL is not allowed";
  if (!DOWNLOAD_FIELDS.includes(field)) {
    const direct = isDirectDownloadLink(value);
    if (direct.isDirectDownload) {
      return direct.reason || "Direct download links are not allowed in this field";
    }
  }
  return null;
}

/**
 * Keeps the known game fields and checks them. An empty string or list means the
 * field is being cleared.
 */
export function cleanGameInput(
  input: unknown
):
  | { ok: true; fields: Record<string, GameFieldValue> }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "No game details were sent" };
  }
  const fields: Record<string, GameFieldValue> = {};
  const invalid = (field: string) => ({
    ok: false as const,
    error: `Invalid value for ${field}`,
  });

  for (const [field, value] of Object.entries(input)) {
    if (value === undefined) continue;

    if (field === "isUnplayable") {
      if (typeof value !== "boolean") return invalid(field);
      fields[field] = value;
    } else if (Object.hasOwn(LIST_FIELDS, field)) {
      if (!Array.isArray(value)) return invalid(field);
      fields[field] = value
        .map((item) => sanitizeString(String(item || ""), LIST_FIELDS[field]))
        .filter(Boolean);
    } else if (Object.hasOwn(CHOICES, field)) {
      if (!CHOICES[field].includes(value as string)) return invalid(field);
      fields[field] = value as string;
    } else if (Object.hasOwn(TEXT_FIELDS, field)) {
      if (typeof value !== "string") return invalid(field);
      fields[field] = sanitizeString(value, TEXT_FIELDS[field]);
    } else if (URL_FIELDS.includes(field)) {
      if (typeof value !== "string") return invalid(field);
      const url = sanitizeString(value, 500);
      const error = url ? urlError(field, url) : null;
      if (error) return { ok: false, error };
      fields[field] = url;
    }
  }
  return { ok: true, fields };
}

/**
 * Rules that span fields, checked on the game as it would be saved. Only fields
 * being changed can fail them, so old data never blocks an unrelated edit.
 */
export function crossFieldError(
  merged: Record<string, unknown>,
  changed: string[]
): string | null {
  const touches = (...fields: string[]) =>
    fields.some((field) => changed.includes(field));
  const text = (field: string) => (merged[field] as string | undefined) || undefined;

  if (
    touches("downloadLink", "purchaseLink", "remasteredName") &&
    text("downloadLink") &&
    (text("purchaseLink") || text("remasteredName"))
  ) {
    return "A game that is sold or remastered can't have a download link.";
  }
  if (touches("downloadLink", "virusTotalUrl")) {
    const check = validateDownloadLinkMatchesVirusTotalGui(
      text("downloadLink"),
      text("virusTotalUrl")
    );
    if (!check.ok) return check.message;
  }
  if (touches("communityAlternativeDownloadLink", "communityAlternativeVirusTotalUrl")) {
    const check = validateDownloadLinkMatchesVirusTotalGui(
      text("communityAlternativeDownloadLink"),
      text("communityAlternativeVirusTotalUrl")
    );
    if (!check.ok) return check.message;
  }
  return null;
}
