"use client";

// One save at a time, so quick toggling can't leave an older choice saved
let queue: Promise<void> = Promise.resolve();

/** Save a theme choice to the account, so other devices pick it up. */
export function saveAccountTheme(userId: string, theme: "dark" | "light") {
  queue = queue.then(async () => {
    try {
      const tokenResponse = await fetch("/api/csrf-token");
      if (!tokenResponse.ok) return;
      const { csrfToken } = await tokenResponse.json();

      await fetch(`/api/users/${userId}/settings`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ theme }),
      });
    } catch {
      // The theme is already applied on this device
    }
  });
}
