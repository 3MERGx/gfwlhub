import { pickAllowedGameFields } from "@/lib/mongo-sanitize";

/** Fields that describe the file behind a download link. */
const LINK_COMPANIONS: Record<string, string[]> = {
  downloadLink: ["virusTotalUrl", "fileName"],
  communityAlternativeDownloadLink: ["communityAlternativeVirusTotalUrl"],
};

/**
 * Removes from a pending submission the fields that an approved one already
 * updated, so the rest can still be reviewed. A scan link or file name follows
 * its download link: it goes when the link is replaced, and stays with a link
 * that is still waiting.
 */
export function removeApprovedFields(
  pending: Record<string, unknown>,
  approved: Record<string, unknown>
) {
  const covered = new Set(Object.keys(pickAllowedGameFields(approved)));

  for (const [link, companions] of Object.entries(LINK_COMPANIONS)) {
    if (covered.has(link)) {
      companions.forEach((field) => covered.add(field));
    } else if (link in pickAllowedGameFields(pending)) {
      companions.forEach((field) => covered.delete(field));
    }
  }

  const removed = Object.keys(pending).filter((field) => covered.has(field));
  const remaining = Object.fromEntries(
    Object.entries(pending).filter(([field]) => !covered.has(field))
  );
  // Empty lists and blank values don't count as something left to review.
  const hasRemaining = Object.values(pickAllowedGameFields(remaining)).some(
    (value) => !Array.isArray(value) || value.length > 0
  );

  return { remaining, removed, hasRemaining };
}
