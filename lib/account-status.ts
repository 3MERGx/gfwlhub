import type { UserStatus } from "@/types/crowdsource";

/** A missing status means the account predates moderation and counts as active. */
export function isAccountActive(status: unknown): boolean {
  return !status || status === "active";
}

/**
 * The status an account returns to when a deletion is undone, so that deleting
 * and signing back in does not clear a block, suspension or restriction.
 */
export function statusAfterRestore(
  account: Record<string, unknown>
): "active" | "suspended" | "restricted" | "blocked" {
  const previous = account.statusBeforeDeletion;
  return previous === "suspended" ||
    previous === "restricted" ||
    previous === "blocked"
    ? previous
    : "active";
}

/**
 * A suspension stops applying once its end date passes. The stored status is
 * left as it was, so anything that reads an account goes through this.
 */
export function effectiveStatus(account: Record<string, unknown>): UserStatus {
  const status = (account.status || "active") as UserStatus;
  if (status !== "suspended" || !account.suspendedUntil) return status;
  const until = new Date(account.suspendedUntil as string | Date).getTime();
  return until <= Date.now() ? "active" : status;
}

/** Deleting an account swaps its email for a stand-in like this one. */
export function isDeletedEmail(email: unknown): boolean {
  return typeof email === "string" && email.endsWith("@deleted.local");
}
