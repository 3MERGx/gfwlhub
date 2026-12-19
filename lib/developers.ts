/** Developers are the site's owners, listed by sign-in email in DEVELOPER_EMAILS. */
export function isDeveloperEmail(email: unknown): boolean {
  if (typeof email !== "string" || !email) return false;
  return (process.env.DEVELOPER_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .includes(email);
}

export const ADMIN_ACCOUNT_ERROR =
  "Only developers can change or moderate admin accounts.";

/** Only a developer may change, moderate, ban or restore an admin account. */
export function mayManageAccount(
  actorEmail: unknown,
  target: Record<string, unknown>
): boolean {
  if (isDeveloperEmail(actorEmail)) return true;
  return target.role !== "admin" && !isDeveloperEmail(target.email);
}
