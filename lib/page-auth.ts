import { redirect, forbidden } from "next/navigation";
import { getValidSession } from "@/lib/api-auth";
import type { Session } from "next-auth";
import { isAccountActive } from "@/lib/account-status";

async function requireSignedInPage(callbackPath: string): Promise<Session> {
  const session = await getValidSession();
  if (!session) {
    redirect(`/auth/signin?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }
  return session;
}

/**
 * Server-side gate for reviewer/admin pages.
 */
export async function requireStaffPage(
  callbackPath: string
): Promise<Session> {
  const session = await requireSignedInPage(callbackPath);
  const role = session.user.role;
  const isStaff = role === "reviewer" || role === "admin";
  if (!isStaff || !isAccountActive(session.user.status)) {
    forbidden();
  }
  return session;
}

/**
 * Server-side gate for admin-only pages.
 */
export async function requireAdminPage(
  callbackPath: string
): Promise<Session> {
  const session = await requireStaffPage(callbackPath);
  if (session.user.role !== "admin") {
    forbidden();
  }
  return session;
}

/**
 * Server-side gate for the OpenLIVE status editor (its developer and admins).
 * It sits outside /dashboard so the developer role never passes a staff gate.
 */
export async function requireOpenLivePage(
  callbackPath: string
): Promise<Session> {
  const session = await requireSignedInPage(callbackPath);
  const role = session.user.role;
  const allowed = role === "openlive" || role === "admin";
  if (!allowed || !isAccountActive(session.user.status)) {
    forbidden();
  }
  return session;
}
