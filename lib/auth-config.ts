import { NextAuthOptions } from "next-auth";
import GithubProvider from "next-auth/providers/github";
import DiscordProvider from "next-auth/providers/discord";
import GoogleProvider from "next-auth/providers/google";
import { MongoDBAdapter } from "@/lib/mongodb-adapter";
import clientPromise from "@/lib/mongodb";
import { safeLog } from "@/lib/security";
import { toObjectId } from "@/lib/mongo-sanitize";
import {
  getSessionVersion,
  incrementSessionVersion,
} from "@/lib/session-version";
import {
  effectiveStatus,
  isDeletedEmail,
  statusAfterRestore,
} from "@/lib/account-status";
import { restoreDeletedUser } from "@/lib/crowdsource-service-mongodb";
import { isDeveloperEmail } from "@/lib/developers";
import { AUTO_SIGN_OUT_COOKIE } from "@/lib/auto-signout-cookie";
import { cookies } from "next/headers";
import { providerConfirmsEmail } from "@/lib/verified-email";

const adminEmails =
  process.env.DEVELOPER_EMAILS?.split(",").map((email) => email.trim()) || [];

export const authOptions: NextAuthOptions = {
  adapter: MongoDBAdapter(),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      // No account linking - each OAuth provider creates a separate user
      httpOptions: {
        timeout: 10000, // Increase timeout to 10 seconds for OAuth requests
      },
    }),
    // GitHub OAuth - Add credentials when ready
    ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
      ? [
          GithubProvider({
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
            issuer: "https://github.com/login/oauth",
            authorization: {
              params: {
                scope: "read:user user:email",
              },
            },
            httpOptions: {
              timeout: 10000, // Increase timeout to 10 seconds for OAuth requests
            },
          }),
        ]
      : []),
    // Discord OAuth - Add credentials when ready
    ...(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET
      ? [
          DiscordProvider({
            clientId: process.env.DISCORD_CLIENT_ID,
            clientSecret: process.env.DISCORD_CLIENT_SECRET,
            // Discord now sends RFC 9207 `iss=https://discord.com` on the callback.
            issuer: "https://discord.com",
            httpOptions: {
              timeout: 10000, // Increase timeout to 10 seconds for OAuth requests
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    async jwt({ token, user, account }) {
      // Always fetch fresh user data from database to ensure role/status changes are reflected
      const client = await clientPromise;
      const db = client.db("GFWL");
      const usersCollection = db.collection("users");

      // When user signs in (initial login)
      if (user) {
        // user.id from adapter is always a valid MongoDB ObjectId string
        // Optimize: Use a single query with $or to find user by multiple criteria
        let dbUser = null;
        
        try {
          // Build query conditions
          const queryConditions: Record<string, unknown>[] = [];
          
          // First, try to find by ID (most reliable)
        const userObjectId = toObjectId(user.id);
        if (userObjectId) {
            queryConditions.push({ _id: userObjectId });
        }
        
          // Also try by email if available
          if (user.email) {
            queryConditions.push({ email: user.email });
        }
        
          // Also try by provider account ID if available
          if (account) {
            queryConditions.push({
            "providerInfo.provider": account.provider,
            "providerInfo.providerAccountId": account.providerAccountId,
          });
          }
          
          // Execute single query with $or if we have conditions
          if (queryConditions.length > 0) {
            dbUser = await usersCollection.findOne({
              $or: queryConditions,
            });
          }
        } catch (error) {
          safeLog.error("JWT callback: Error finding user:", error);
        }

        if (dbUser) {
          // Existing user found - use database values
          token.id = dbUser._id.toString();
          token.role = dbUser.role || "user";
          token.status = effectiveStatus(dbUser);
          token.submissionsCount = dbUser.submissionsCount || 0;
          token.approvedCount = dbUser.approvedCount || 0;
          token.rejectedCount = dbUser.rejectedCount || 0;
          token.sessionVersion = getSessionVersion(dbUser.sessionVersion);
          token.lastActivity = Math.floor(Date.now() / 1000); // Set initial activity time

          // Always use fresh name and image from database (updated on sign-in from OAuth)
          if (dbUser.name) {
            token.name = dbUser.name;
          }
          if (dbUser.image) {
            token.picture = dbUser.image; // NextAuth uses 'picture' for image
          }

          // Ensure email is set in token even if it was null initially
          if (!token.email && dbUser.email) {
            token.email = dbUser.email;
          }
        } else {
          // New user - user was just created by adapter but not yet in our query
          // Use user.id from adapter (which is a valid ObjectId string)
          token.id = user.id;
          token.role =
            user.email && adminEmails.includes(user.email) ? "admin" : "user";
          token.status = "active";
          token.submissionsCount = 0;
          token.approvedCount = 0;
          token.rejectedCount = 0;
          token.sessionVersion = 0;
          token.lastActivity = Math.floor(Date.now() / 1000); // Set initial activity time

          // Set name and image from OAuth provider
          if (user.name) {
            token.name = user.name;
          }
          if (user.image) {
            token.picture = user.image;
          }
        }
      } else if (token.id) {
        // On subsequent requests, refresh user data from database
        // This ensures role/status changes are reflected immediately
        // Also updates name and image from OAuth provider (updated on sign-in)
        
        // Validate that token.id is a valid MongoDB ObjectId
        let dbUser = null;
        try {
          // Check if token.id is a valid ObjectId format
          const tokenObjectId = toObjectId(token.id as string);
          if (tokenObjectId) {
            dbUser = await usersCollection.findOne({
              _id: tokenObjectId,
            });
          } else {
            safeLog.warn(`JWT callback: Invalid ObjectId format for token.id=${token.id}`);
            // If token.id is not a valid ObjectId, keep existing token (don't invalidate)
            return token;
          }
        } catch (error) {
          safeLog.error(`JWT callback: Error querying user ${token.id}:`, error);
          // On error, keep existing token (don't invalidate)
          return token;
        }

        if (dbUser) {
          const currentVersion = getSessionVersion(dbUser.sessionVersion);
          const tokenVersion = getSessionVersion(token.sessionVersion);
          if (tokenVersion !== currentVersion) {
            safeLog.warn(
              `Session invalidated: session version mismatch for user ${token.id}`
            );
            return {
              ...token,
              error: "SessionInvalidated",
            };
          }

          // Session rotation on privilege escalation
          // If role changed, invalidate session to force re-authentication
          // Only check if we have a previous role (skip on first request after sign-in)
          const previousRole = token.role as string | undefined;
          const currentRole = dbUser.role || "user";
          
          // Only invalidate if:
          // 1. We have a previous role (not undefined/empty - means not first request)
          // 2. The role actually changed
          // This prevents invalidating on initial sign-in where token.role might not be set yet
          if (previousRole && previousRole.trim() !== "" && previousRole !== currentRole) {
            // Role changed - invalidate session
            safeLog.warn(`Session invalidated: role changed from ${previousRole} to ${currentRole} for user ${token.id}`);
            return {
              ...token,
              error: "SessionInvalidated",
              role: currentRole, // Update role but mark as invalidated
            };
          }

          // Session timeout check (inactivity timeout)
          const now = Math.floor(Date.now() / 1000);
          const INACTIVITY_TIMEOUT = 30 * 60; // 30 minutes in seconds
          
          // Ensure lastActivity is set (should be set on sign-in, but handle edge case)
          if (!token.lastActivity) {
            token.lastActivity = now;
          } else {
            // Check timeout only if we have a valid previous activity timestamp
            const lastActivity = token.lastActivity as number;
            // Only expire if inactivity exceeds timeout (not on first request)
            if (lastActivity > 0 && now - lastActivity > INACTIVITY_TIMEOUT) {
              // Session expired due to inactivity
              safeLog.warn(`Session expired: inactivity timeout exceeded for user ${token.id}`);
              return {
                ...token,
                error: "SessionExpired",
              };
            }
          }

          // Update last activity timestamp on every request
          token.lastActivity = now;

          token.role = currentRole;
          token.status = effectiveStatus(dbUser);
          token.submissionsCount = dbUser.submissionsCount || 0;
          token.approvedCount = dbUser.approvedCount || 0;
          token.rejectedCount = dbUser.rejectedCount || 0;

          // Always update name and image from database (which gets updated on sign-in from OAuth)
          if (dbUser.name) {
            token.name = dbUser.name;
          }
          if (dbUser.image) {
            token.picture = dbUser.image; // NextAuth uses 'picture' for image
          }

          // Update email if it's now available (e.g., GitHub user who previously had null email)
          if (
            dbUser.email &&
            (!token.email || token.email.includes(".local"))
          ) {
            token.email = dbUser.email;
          }
        } else {
          // User not found in database - this shouldn't happen after sign-in
          // but if it does, log it and keep the token as-is (don't invalidate)
          safeLog.warn(`JWT callback: User ${token.id} not found in database, keeping existing token`);
        }
      }

      return token;
    },
    async session({ session, token }) {
      // Check if session was invalidated or expired
      // Return a session object with error flag instead of null to prevent NextAuth errors
      if (token.error === "SessionInvalidated" || token.error === "SessionExpired") {
        safeLog.warn(`Session callback: Session ${token.error} for token.id=${token.id}`);
        // Return a session object with minimal data and error flag
        // This prevents NextAuth from throwing "Cannot convert undefined or null to object" errors
        // The client-side code will handle the error and sign out the user
        if (session && session.user) {
          return {
            ...session,
            user: {
              ...session.user,
              id: "",
              email: "",
              name: "",
              role: "user" as const,
              status: "active" as const,
              submissionsCount: 0,
              approvedCount: 0,
              rejectedCount: 0,
            },
            error: token.error,
          };
        }
        // Fallback if session is null/undefined - return a minimal valid session
        return {
          user: {
            id: "",
            email: "",
            name: "",
            role: "user" as const,
            status: "active" as const,
            submissionsCount: 0,
            approvedCount: 0,
            rejectedCount: 0,
          },
          error: token.error,
          expires: new Date().toISOString(),
        };
      }

      // If token doesn't have an ID, session is not valid (shouldn't happen, but safety check)
      if (!token.id) {
        safeLog.warn("Session callback: token.id is missing");
        return session;
      }

      // If session is missing, something went wrong
      if (!session) {
        safeLog.warn("Session callback: session is null/undefined");
        return session;
      }

      // Add custom user data to session from JWT token
      if (session?.user) {
        session.user.id = token.id as string;
        if (typeof token.email === "string" && token.email.length > 0) {
          session.user.email = token.email;
        }
        session.user.role =
          (token.role as "user" | "openlive" | "reviewer" | "admin") || "user";
        session.user.status =
          (token.status as "active" | "suspended" | "restricted" | "blocked") ||
          "active";
        session.user.submissionsCount = (token.submissionsCount as number) || 0;
        session.user.approvedCount = (token.approvedCount as number) || 0;
        session.user.rejectedCount = (token.rejectedCount as number) || 0;

        // Check if user is a developer (for client-side UI checks only)
        // SECURITY NOTE: This flag is for UI convenience only. All authorization
        // must be verified server-side in API endpoints. The flag is set server-side
        // from a server-only env var, and the JWT is signed, so clients cannot forge it.
        // However, we still verify server-side in all API endpoints as defense-in-depth.
        const userEmail = session.user.email;
        const isDeveloper = userEmail && adminEmails.includes(userEmail);
        interface SessionUserWithDeveloper {
          isDeveloper?: boolean;
        }
        (session.user as SessionUserWithDeveloper).isDeveloper =
          isDeveloper || false;

        // Update name and image from token (which gets fresh data from database)
        if (token.name) {
          session.user.name = token.name as string;
        }
        if (token.picture) {
          session.user.image = token.picture as string;
        }
      }
      return session;
    },
    async signIn({ user, account, profile }) {
      if (!account) return true;

      const client = await clientPromise;
      const db = client.db("GFWL");
      const usersCollection = db.collection("users");

      // A developer address grants admin rights, so the provider must vouch for
      // it at the point it gets attached: to a new account, or to a restored one
      // (whose stored email is a stand-in). An account already linked to this
      // sign-in keeps the address it has, even if the provider's has changed.
      const providerEmail = (profile as { email?: string } | undefined)?.email;
      const linked = await usersCollection.findOne({
        $or: [
          {
            "providerInfo.provider": account.provider,
            "providerInfo.providerAccountId": account.providerAccountId,
          },
          {
            provider: account.provider,
            providerAccountId: account.providerAccountId,
          },
        ],
      });
      let address: string | null | undefined;
      if (!linked) address = user.email;
      else if (isDeletedEmail(linked.email)) address = providerEmail;

      if (
        address &&
        isDeveloperEmail(address) &&
        !(await providerConfirmsEmail(
          account.provider,
          profile,
          account.access_token,
          address
        ))
      ) {
        safeLog.warn(
          `Sign-in refused: ${account.provider} did not confirm a developer email`
        );
        return false;
      }

      // Check if provider is permanently banned
      const bannedProvider = await db.collection("bannedProviders").findOne({
        provider: account.provider,
        providerAccountId: account.providerAccountId,
      });

      if (bannedProvider) {
        return false; // Permanently banned - no sign-in allowed
      }

      // Check for existing user by provider info first (handles deleted accounts)
      let dbUser = await usersCollection.findOne({
        "providerInfo.provider": account.provider,
        "providerInfo.providerAccountId": account.providerAccountId,
      });

      // Also check by email if available
      if (!dbUser && user.email) {
        dbUser = await usersCollection.findOne({ email: user.email });
      }

      if (dbUser) {
        // Check if account was deleted
        if (dbUser.status === "deleted") {
          // Check if account was anonymized (past grace period)
          if (dbUser.anonymizedAt) {
            // Cannot restore anonymized accounts
            return "/auth/error?error=AccountDeleted";
          }

          // Deleting an account must not lift a block or suspension
          const restoredStatus = statusAfterRestore(dbUser);
          if (restoredStatus === "blocked") {
            return false;
          }

          // Restore the account within 30 days of deletion, name, picture and
          // content included. Past that it takes a developer, as with an admin's
          // restore, and a developer signing in is one.
          if (
            !(await restoreDeletedUser(
              String(dbUser._id),
              isDeveloperEmail(address)
            ))
          ) {
            return "/auth/error?error=AccountDeleted";
          }
        } else if (dbUser.status === "blocked") {
          // Check if account is blocked - prevent sign-in
          return false; // Block sign-in completely
        }

        // Suspended users can sign in but won't be able to submit corrections

        // Put the real email back, whether this sign-in restored the account or
        // an admin did earlier. Skipped if another account has taken it since.
        if (
          providerEmail &&
          isDeletedEmail(dbUser.email) &&
          !(await usersCollection.findOne({ email: providerEmail }))
        ) {
          await usersCollection.updateOne(
            { _id: dbUser._id },
            { $set: { email: providerEmail } }
          );
        }
      }

      return true;
    },
    async redirect({ url, baseUrl }) {
      // Parse the URL to check for callbackUrl and handle different cases
      try {
        const urlObj = new URL(url, baseUrl);
        const pathname = urlObj.pathname;
        const callbackUrl = urlObj.searchParams.get("callbackUrl");
        
        // If there's a callbackUrl in the query params, use it
        if (callbackUrl) {
          const decodedCallbackUrl = decodeURIComponent(callbackUrl);
          safeLog.log("NextAuth redirect callback - Found callbackUrl in query params:", decodedCallbackUrl);
          if (decodedCallbackUrl.startsWith("/") && !decodedCallbackUrl.startsWith("/dashboard")) {
            return `${baseUrl}${decodedCallbackUrl}`;
          }
        }
        
        // If redirecting to sign-in page, preserve the full URL with query params
        // The client-side code will check localStorage for callbackUrl
        if (pathname === "/auth/signin") {
          safeLog.log("NextAuth redirect callback - Redirecting to sign-in page, client will check localStorage for callbackUrl");
          return url; // Return the full URL with query params
        }
      } catch (error) {
        // If URL parsing fails, continue with normal logic
        safeLog.log("NextAuth redirect callback - URL parsing failed:", error);
      }

      // If URL is a relative path (starts with /), use it directly
      // This is how NextAuth passes the callbackUrl after OAuth
      if (url && url.startsWith("/")) {
        // If it's a dashboard route, redirect to homepage (regular users can't access)
        if (url.startsWith("/dashboard")) {
          safeLog.log("NextAuth redirect callback - Dashboard route detected, redirecting to homepage");
          return `${baseUrl}/`;
        }
        // If url is just "/" or empty, it means callbackUrl was lost
        // Redirect to sign-in page - client will check localStorage
        if (url === "/" || url === "") {
          safeLog.log("NextAuth redirect callback - Empty callbackUrl detected, redirecting to sign-in - client will check localStorage");
          return `${baseUrl}/auth/signin`;
        }
        // For simple page navigations (not OAuth flows), just return the URL without logging
        // This reduces noise in logs during normal navigation
        return `${baseUrl}${url}`;
      }
      
      // If URL is a full URL with same origin, use it directly
      try {
        if (url && new URL(url).origin === baseUrl) {
          // For simple page navigations (not OAuth flows), just return the URL without logging
          // This reduces noise in logs during normal navigation
          return url; // Preserve query params
      }
      } catch {
        // Invalid URL, continue to default
      }
      
      // Default redirect to sign-in page - client will check localStorage for callbackUrl
      safeLog.log("NextAuth redirect callback - Default redirect to sign-in - callbackUrl was lost, client will check localStorage");
      return `${baseUrl}/auth/signin`;
    },
  },
  events: {
    async createUser({ user }) {
      // Custom fields are set by our adapter, but we can add additional fields here if needed
      // The adapter already stores provider info in the user document
      const client = await clientPromise;
      const db = client.db("GFWL");
      const usersCollection = db.collection("users");
      const objectId = toObjectId(user.id);
      if (!objectId) return;

      // Handle GitHub users with private emails - use provider account ID as fallback
      // GitHub may return null email if user has private email settings
      let userEmail = user.email;
      if (!userEmail) {
        // Get the user document to find provider info
        const dbUser = await usersCollection.findOne({
          _id: objectId,
        });
        const providerInfo = dbUser?.providerInfo || {};

        // If still no email, use a placeholder based on provider account ID
        if (providerInfo.providerAccountId) {
          userEmail = `${providerInfo.providerAccountId}@${
            providerInfo.provider || "github"
          }.local`;
        } else {
          // Last resort: use user ID
          userEmail = `user-${user.id}@unknown.local`;
        }

        // Update the user document with the email
        await usersCollection.updateOne(
          { _id: objectId },
          { $set: { email: userEmail } }
        );
      }

      const role =
        userEmail && adminEmails.includes(userEmail) ? "admin" : "user";

      // Update with our custom fields (adapter already created the user)
      // This ensures ALL new users start with active status
      await usersCollection.updateOne(
        { _id: objectId },
        {
          $set: {
            role,
            status: "active", // Always set to active for new users
            submissionsCount: 0,
            approvedCount: 0,
            rejectedCount: 0,
            lastLoginAt: new Date(),
            sessionVersion: 0,
          },
        }
      );
    },
    async signIn({ user }) {
      // Update last login and check admin status on each sign in
      const client = await clientPromise;
      const db = client.db("GFWL");
      const usersCollection = db.collection("users");
      const objectId = toObjectId(user.id);
      if (!objectId) return;

      const existingUser = await usersCollection.findOne({
        _id: objectId,
      });

      const updates: {
        lastLoginAt: Date;
        email?: string;
        name?: string;
        image?: string;
        status?: string;
        submissionsCount?: number;
        approvedCount?: number;
        rejectedCount?: number;
        role?: string;
        sessionVersion?: number;
      } = {
        lastLoginAt: new Date(),
      };

      // Update email if it's now available (e.g., GitHub user who previously had null email)
      // Only update if the new email is not a placeholder
      if (
        user.email &&
        !user.email.includes(".local") &&
        !user.email.includes("@unknown")
      ) {
        // If user had a placeholder email, replace it with the real one
        if (
          !existingUser?.email ||
          existingUser.email.includes(".local") ||
          existingUser.email.includes("@unknown")
        ) {
          updates.email = user.email;
        }
      }

      // Always update name and image from OAuth provider to keep them current
      // This ensures users have the most up-to-date profile information
      if (user.name) {
        updates.name = user.name;
      }
      if (user.image) {
        updates.image = user.image;
      }

      // Promote to admin if email is in admin list and not already admin
      if (
        user.email &&
        !user.email.includes(".local") &&
        !user.email.includes("@unknown") &&
        adminEmails.includes(user.email) &&
        existingUser?.role !== "admin"
      ) {
        updates.role = "admin";
      }

      // Ensure default fields exist if they don't - this fixes users created before we added these fields
      if (!existingUser?.role) {
        updates.role =
          user.email &&
          !user.email.includes(".local") &&
          !user.email.includes("@unknown") &&
          adminEmails.includes(user.email)
            ? "admin"
            : "user";
      }
      // Always set status to active if it's missing (for existing users without status field)
      if (!existingUser?.status || existingUser.status === undefined) {
        updates.status = "active";
      }
      if (existingUser?.submissionsCount === undefined) {
        updates.submissionsCount = 0;
      }
      if (existingUser?.approvedCount === undefined) {
        updates.approvedCount = 0;
      }
      if (existingUser?.rejectedCount === undefined) {
        updates.rejectedCount = 0;
      }
      if (existingUser?.sessionVersion === undefined) {
        updates.sessionVersion = 0;
      }

      await usersCollection.updateOne(
        { _id: objectId },
        {
          $set: updates,
        }
      );
    },
    async linkAccount() {
      // Provider info is already stored in user document by our adapter
      // This event is called after linkAccount, so we can add any additional logic here
    },
    async signOut(message) {
      const token = "token" in message ? message.token : undefined;
      const userId =
        token && typeof token.id === "string" ? token.id : undefined;
      if (!userId) {
        return;
      }

      try {
        // Choosing Sign out ends the account's sessions everywhere. A session
        // that timed out or went stale must not: each other browser would then
        // sign itself out and revoke the rest again, including a fresh one.
        if ((await cookies()).has(AUTO_SIGN_OUT_COOKIE)) return;

        const objectId = toObjectId(userId);
        if (!objectId) return;
        const client = await clientPromise;
        const account = await client
          .db("GFWL")
          .collection("users")
          .findOne({ _id: objectId });
        const current = getSessionVersion(account?.sessionVersion);
        if (getSessionVersion(token?.sessionVersion) !== current) return;

        await incrementSessionVersion(userId);
      } catch (error) {
        safeLog.error("Failed to revoke session on sign-out:", error);
      }
    },
  },
  pages: {
    signIn: "/auth/signin",
    error: "/auth/error",
  },
  session: {
    strategy: "jwt", // JWT strategy doesn't require sessions collection
    maxAge: 24 * 60 * 60, // 24 hours absolute timeout
    updateAge: 60 * 60, // Refresh rolling session hourly
  },
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === "production" 
        ? `__Secure-next-auth.session-token`
        : `next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax", // CSRF protection - allows OAuth redirects
        path: "/",
        secure: process.env.NODE_ENV === "production", // HTTPS only in production
      },
    },
  },
  jwt: {
    maxAge: 24 * 60 * 60, // 24 hours — must match session.maxAge
  },
  secret: process.env.NEXTAUTH_SECRET,
};
