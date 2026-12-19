/**
 * Whether the sign-in provider vouches that this address belongs to the person.
 * Some providers hand over an address before its owner has confirmed it.
 */
export async function providerConfirmsEmail(
  provider: string,
  profile: unknown,
  accessToken: string | undefined,
  email: string
): Promise<boolean> {
  const wanted = email.toLowerCase();
  const data = (profile ?? {}) as {
    email?: string;
    email_verified?: boolean;
    verified?: boolean;
  };
  const sameAsProfile = data.email?.toLowerCase() === wanted;

  if (provider === "google") return sameAsProfile && data.email_verified === true;
  if (provider === "discord") return sameAsProfile && data.verified === true;
  if (provider !== "github" || !accessToken) return false;

  // GitHub's profile carries no flag, so ask for the account's address list
  try {
    const response = await fetch("https://api.github.com/user/emails", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "oauth-sign-in",
      },
    });
    if (!response.ok) return false;
    const entries = (await response.json()) as {
      email: string;
      verified: boolean;
    }[];
    return entries.some(
      (entry) => entry.verified && entry.email.toLowerCase() === wanted
    );
  } catch {
    return false;
  }
}
