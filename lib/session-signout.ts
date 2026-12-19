"use client";

import { AUTO_SIGN_OUT_COOKIE } from "@/lib/auto-signout-cookie";

type SignOutListener = (signingOut: boolean) => void;

const listeners = new Set<SignOutListener>();
let signingOut = false;

export function isSessionSigningOut(): boolean {
  return signingOut;
}

export function subscribeSessionSigningOut(listener: SignOutListener): () => void {
  listeners.add(listener);
  listener(signingOut);
  return () => {
    listeners.delete(listener);
  };
}

// Set while the visitor deletes their own account, so the session that ends
// with it isn't reported as a surprise
let expectedEnd = false;

export function expectSessionEnd(expected: boolean): void {
  expectedEnd = expected;
}

export function isSessionEndExpected(): boolean {
  return expectedEnd;
}

export function beginSessionSignOut(): boolean {
  if (signingOut) return false;
  signingOut = true;
  listeners.forEach((listener) => listener(true));
  return true;
}

/**
 * Hide signed-in UI immediately, then clear the NextAuth session.
 * Protected routes navigate to sign-in; public pages stay so the toast and
 * Sign In button can appear together instead of a stale avatar.
 */
export async function signOutDueToSessionEnd(reason: string): Promise<void> {
  beginSessionSignOut();
  // Only this browser is done; the account's other sessions stay signed in
  if (typeof document !== "undefined") {
    document.cookie = `${AUTO_SIGN_OUT_COOKIE}=1; path=/api/auth; max-age=10; SameSite=Lax`;
  }
  try {
    const { signOut } = await import("next-auth/react");
    await signOut({ redirect: false });
  } catch {
    // Header is already in the signed-out state even if NextAuth throws.
  }
  if (typeof window === "undefined") return;

  const path = window.location.pathname;
  const onProtectedPage =
    path.startsWith("/dashboard") ||
    path.startsWith("/settings") ||
    path.startsWith("/become-reviewer");

  if (onProtectedPage) {
    window.location.replace(`/auth/signin?reason=${encodeURIComponent(reason)}`);
  }
}
