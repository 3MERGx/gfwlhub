"use client";

import { signIn, useSession } from "next-auth/react";
import {
  FaGoogle,
  FaGithub,
  FaDiscord,
  FaShieldAlt,
  FaClock,
  FaCheckCircle,
  FaInfoCircle,
} from "react-icons/fa";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import BackLink from "@/components/BackLink";
import { safeLog } from "@/lib/security";

function SignInContent() {
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const [lastUsedProvider, setLastUsedProvider] = useState<string | null>(null);
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Get the callback URL from query params, localStorage, or default to homepage
  // Priority: URL params > localStorage > referrer > default
  const storedCallbackUrlLS = typeof window !== "undefined" 
    ? (() => {
        try {
          return localStorage.getItem("gfwl_callback_url");
        } catch {
          // localStorage might be unavailable (private browsing, etc.)
          return null;
        }
      })()
    : null;
  
  // Get callbackUrl from URL params
  // Try useSearchParams first, then fallback to window.location.search
  let urlCallbackUrl = searchParams.get("callbackUrl") || searchParams.get("from");
  
  // Fallback: Read directly from window.location.search if useSearchParams didn't work
  if (!urlCallbackUrl && typeof window !== "undefined") {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      urlCallbackUrl = urlParams.get("callbackUrl") || urlParams.get("from");
    } catch {
      // Invalid URL, ignore
    }
  }
  
  // Try to extract callbackUrl from referrer if it's a valid game/page URL
  let referrerCallbackUrl: string | null = null;
  if (typeof window !== "undefined" && document.referrer) {
    try {
      const referrerUrl = new URL(document.referrer);
      const referrerPath = referrerUrl.pathname;
      // Only use referrer if it's a valid page (not homepage, not sign-in, not dashboard)
      if (referrerPath && referrerPath !== "/" && referrerPath !== "/auth/signin" && !referrerPath.startsWith("/dashboard")) {
        referrerCallbackUrl = referrerPath;
      }
    } catch {
      // Invalid referrer URL, ignore
    }
  }
  
  // Get from URL params (if present), then localStorage, then referrer, then default
  const rawCallbackUrl =
    urlCallbackUrl || 
    storedCallbackUrlLS ||
    referrerCallbackUrl ||
    "/";
  
  // Decode the callbackUrl if it's URL-encoded
  const decodedCallbackUrl = rawCallbackUrl !== "/" 
    ? (() => {
        try {
          return decodeURIComponent(rawCallbackUrl);
        } catch {
          // Invalid encoding, use as-is
          return rawCallbackUrl;
        }
      })()
    : rawCallbackUrl;
  const callbackUrl = decodedCallbackUrl.startsWith("/dashboard")
    ? "/"
    : decodedCallbackUrl;

  // Debug logging removed - only log errors if needed

  // CRITICAL: Store callbackUrl in localStorage IMMEDIATELY (synchronously) when component renders
  // This ensures it's available before any OAuth redirect happens
  // localStorage works even if cookies are disabled
  if (typeof window !== "undefined" && callbackUrl && callbackUrl !== "/") {
    try {
      const currentStored = localStorage.getItem("gfwl_callback_url");
      if (currentStored !== callbackUrl) {
        localStorage.setItem("gfwl_callback_url", callbackUrl);
        // Only log in development
        if (process.env.NODE_ENV === "development") {
          safeLog.log("Stored callbackUrl in localStorage:", callbackUrl);
        }
      }
    } catch {
      // localStorage might be unavailable, continue without it
    }
  }

  // Redirect authenticated users away from sign-in page
  useEffect(() => {
    if (status === "authenticated" && session) {
      // Get callbackUrl from URL params, localStorage, or default to homepage
      // localStorage works even if cookies are disabled
      const urlCallbackUrl = searchParams.get("callbackUrl");
      const storedCallbackUrlFromLS = localStorage.getItem("gfwl_callback_url");
      
      // Check if we're coming back from OAuth by checking the URL parameters
      // OAuth providers add code= and state= parameters when redirecting back
      const isComingFromOAuth = window.location.search.includes("code=") || 
                                  window.location.search.includes("state=") ||
                                  window.location.search.includes("error=");
      
      // Log all localStorage items for debugging
      const allLocalStorageItems: Record<string, string> = {};
      if (typeof window !== "undefined") {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key) {
            allLocalStorageItems[key] = localStorage.getItem(key) || "";
          }
        }
      }
      
      safeLog.log("Auth redirect check:", {
        urlCallbackUrl,
        storedCallbackUrlFromLS,
        callbackUrl,
        status,
        hasSession: !!session,
        pathname: window.location.pathname,
        isComingFromOAuth,
        search: window.location.search,
        fullUrl: window.location.href,
        allLocalStorageItems,
        documentReferrer: document.referrer,
      });
      
      // Decode URL callbackUrl if present
      const decodedUrlCallbackUrl = urlCallbackUrl 
        ? decodeURIComponent(urlCallbackUrl)
        : null;
      
      // If coming from OAuth and we have a stored callbackUrl, prioritize it
      // Otherwise, prioritize: URL param > localStorage > component state > default
      let finalCallbackUrl: string;
      if (isComingFromOAuth && storedCallbackUrlFromLS) {
        // Coming back from OAuth - use stored callbackUrl
        finalCallbackUrl = storedCallbackUrlFromLS;
        safeLog.log("Coming from OAuth, using stored callbackUrl from localStorage:", finalCallbackUrl);
      } else {
        // Normal flow - check URL params first, then localStorage
        finalCallbackUrl = decodedUrlCallbackUrl || storedCallbackUrlFromLS || callbackUrl || "/";
      }
      
      // Ensure it's not a dashboard route (regular users can't access)
      if (finalCallbackUrl.startsWith("/dashboard")) {
        finalCallbackUrl = "/";
      }
      
      // Clean up stored callbackUrl after using it
      if (storedCallbackUrlFromLS) {
        localStorage.removeItem("gfwl_callback_url");
        safeLog.log("Cleaned up stored callbackUrl from localStorage");
      }
      
      safeLog.log("Redirecting authenticated user to:", finalCallbackUrl);
      
      // Redirect immediately (no delay needed)
      router.replace(finalCallbackUrl);
    }
  }, [status, session, router, callbackUrl, searchParams]);

  // Also store in useEffect as backup (in case URL changes)
  useEffect(() => {
    if (callbackUrl && callbackUrl !== "/") {
      const currentStored = localStorage.getItem("gfwl_callback_url");
      if (currentStored !== callbackUrl) {
        localStorage.setItem("gfwl_callback_url", callbackUrl);
        safeLog.log("Stored callbackUrl in localStorage (useEffect backup):", callbackUrl);
      }
    }
  }, [callbackUrl]);
  
  // On mount, check if we have a referrer and no callbackUrl stored
  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("gfwl_callback_url");
      if (!stored && document.referrer) {
        try {
          const referrerUrl = new URL(document.referrer);
          const referrerPath = referrerUrl.pathname;
          // Only use referrer if it's a valid page (not homepage, not sign-in, not dashboard)
          if (referrerPath && referrerPath !== "/" && referrerPath !== "/auth/signin" && !referrerPath.startsWith("/dashboard")) {
            localStorage.setItem("gfwl_callback_url", referrerPath);
            safeLog.log("Stored referrer as callbackUrl in localStorage (on mount):", referrerPath);
          }
        } catch {
          // Invalid referrer URL, ignore
        }
      }
    }
  }, []);

         // Load last used provider from localStorage on mount
         useEffect(() => {
           try {
             const storedProvider = localStorage.getItem("gfwl_last_provider");
             if (storedProvider) {
               setLastUsedProvider(storedProvider);
             }
           } catch {
             // localStorage might be unavailable, continue without it
           }
         }, []);

  // Show loading state while checking authentication
  if (status === "loading") {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-[rgb(var(--bg-primary))]">
        <div className="text-[rgb(var(--text-primary))]">Loading...</div>
      </div>
    );
  }

  // If already authenticated, show message while redirecting
  if (status === "authenticated" && session) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-[rgb(var(--bg-primary))]">
        <div className="max-w-md w-full bg-[rgb(var(--bg-card))] p-8 rounded-2xl border border-link/50 shadow-2xl text-center">
          <div className="inline-block p-3 bg-olive rounded-full mb-4">
            <FaCheckCircle className="text-white" size={32} />
          </div>
          <h2 className="text-2xl font-bold text-[rgb(var(--text-primary))] mb-2">
            Already Signed In
          </h2>
          <div className="mb-4 p-3 bg-olive/10 border border-link/30 rounded-lg">
            <p className="text-[rgb(var(--text-primary))] font-medium">
              {session.user?.name || session.user?.email}
            </p>
          </div>
          <div className="mb-6 space-y-2">
            <p className="text-[rgb(var(--text-secondary))]">
              You&apos;re already signed in. Redirecting you...
            </p>
            <div className="flex items-center justify-center gap-2 text-[rgb(var(--text-muted))] text-sm">
              <FaInfoCircle size={14} />
              <span>
                To sign in with a different provider, please sign out first.
              </span>
            </div>
          </div>
          <Link
            href={callbackUrl}
            className="inline-block px-6 py-3 bg-olive hover:bg-olive-hover text-white font-medium rounded-xl transition-colors"
          >
            Continue Now
          </Link>
        </div>
      </div>
    );
  }

  const handleSignIn = async (provider: string) => {
    setIsLoading(provider);
    try {
      // Store this provider as last used
      try {
        localStorage.setItem("gfwl_last_provider", provider);
        localStorage.setItem("gfwl_last_provider_time", new Date().toISOString());
      } catch {
        // localStorage might be unavailable, continue anyway
      }

      // CRITICAL: Re-check localStorage right before OAuth to ensure we have the latest value
      // The callbackUrl from component state might be "/" if detection failed
      let finalCallbackUrl = callbackUrl;
      
      if (typeof window !== "undefined") {
        try {
          const latestStored = localStorage.getItem("gfwl_callback_url");
          if (latestStored && latestStored !== "/" && latestStored !== callbackUrl) {
            // If localStorage has a different (non-default) value, use it
            finalCallbackUrl = latestStored;
          }
        } catch {
          // localStorage might be unavailable, use callbackUrl from state
        }
      }

      // CRITICAL: Store callbackUrl in localStorage BEFORE OAuth redirect
      // NextAuth doesn't reliably preserve callbackUrl through OAuth flow
      // localStorage works even if cookies are disabled
      if (finalCallbackUrl && finalCallbackUrl !== "/") {
        try {
          localStorage.setItem("gfwl_callback_url", finalCallbackUrl);
        } catch {
          // localStorage might be unavailable, continue anyway
        }
      }
      
      // Ensure callbackUrl is a valid relative path
      const validCallbackUrl = finalCallbackUrl && finalCallbackUrl.startsWith("/") 
        ? finalCallbackUrl 
        : "/";
      
      // Use signIn with callbackUrl option - NextAuth should preserve it in OAuth state
      // If NextAuth loses it, the client-side code will use localStorage as backup
      await signIn(provider, { 
        callbackUrl: validCallbackUrl,
        redirect: true 
      });
    } catch (error) {
      safeLog.error("Sign in error:", error);
      setIsLoading(null);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-[rgb(var(--bg-primary))]">
      <div className="max-w-6xl w-full grid md:grid-cols-2 gap-8 items-center">
        {/* Left Side - Marketing Content */}
        <div className="hidden md:block space-y-8">
          <div>
            <h1 className="text-4xl lg:text-5xl font-bold text-[rgb(var(--text-primary))] mb-4 leading-tight">
              Join the GFWL Hub Community
            </h1>
            <p className="text-xl text-[rgb(var(--text-secondary))] leading-relaxed">
              Help preserve gaming history by contributing accurate information
              about Games for Windows LIVE titles.
            </p>
          </div>

          <ul className="space-y-3 list-disc pl-5 text-[rgb(var(--text-secondary))]">
            <li>Submit corrections and updates so game information stays accurate.</li>
            <li>Work with other players to preserve classic GFWL titles.</li>
            <li>Sign in with OAuth. We never store your passwords.</li>
          </ul>

          <div className="pt-4 border-t border-[rgb(var(--border-color))]">
            <p className="text-[rgb(var(--text-muted))] text-sm">
              Need help?{" "}
              <Link
                href="/contact"
                className="text-link hover:text-link-hover transition-colors"
              >
                Communities
              </Link>
            </p>
          </div>
        </div>

        {/* Right Side - Sign In Form */}
        <div className="w-full">
          <div className="bg-[rgb(var(--bg-card))] p-8 rounded-2xl border border-[rgb(var(--border-color))] shadow-2xl">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="inline-block p-3 bg-olive rounded-full mb-4">
                <FaShieldAlt className="text-white" size={32} />
              </div>
              <h2 className="text-3xl font-bold text-[rgb(var(--text-primary))] mb-2">
                Sign in to GFWL Hub
              </h2>
              <p className="text-[rgb(var(--text-secondary))]">
                Use Google, Discord, or GitHub. No password needed.
              </p>
            </div>

            {/* Sign In Buttons */}
            <div className="space-y-3">
              {/* Google */}
              <button
                onClick={() => handleSignIn("google")}
                disabled={isLoading !== null}
                aria-busy={isLoading === "google"}
                className={`w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-100 text-gray-900 font-medium py-3.5 px-4 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed btn-layered relative ${
                  lastUsedProvider === "google" ? "ring-2 ring-link" : ""
                }`}
              >
                {lastUsedProvider === "google" && (
                  <div className="absolute -top-2 -right-2 bg-olive text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                    <FaClock size={10} />
                    <span>Last Used</span>
                  </div>
                )}
                <FaGoogle size={20} />
                <span>
                  {isLoading === "google"
                    ? "Signing in..."
                    : "Continue with Google"}
                </span>
              </button>

              {/* Discord */}
              <button
                onClick={() => handleSignIn("discord")}
                disabled={isLoading !== null}
                aria-busy={isLoading === "discord"}
                className={`w-full flex items-center justify-center gap-3 bg-[#5865F2] hover:bg-[#4752C4] text-white font-medium py-3.5 px-4 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed btn-layered relative ${
                  lastUsedProvider === "discord" ? "ring-2 ring-link" : ""
                }`}
              >
                {lastUsedProvider === "discord" && (
                  <div className="absolute -top-2 -right-2 bg-olive text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                    <FaClock size={10} />
                    <span>Last Used</span>
                  </div>
                )}
                <FaDiscord size={20} />
                <span>
                  {isLoading === "discord"
                    ? "Signing in..."
                    : "Continue with Discord"}
                </span>
              </button>

              {/* GitHub */}
              <button
                onClick={() => handleSignIn("github")}
                disabled={isLoading !== null}
                aria-busy={isLoading === "github"}
                className={`w-full flex items-center justify-center gap-3 bg-gray-900 hover:bg-gray-800 text-white font-medium py-3.5 px-4 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed btn-layered border border-gray-700 relative ${
                  lastUsedProvider === "github" ? "ring-2 ring-link" : ""
                }`}
              >
                {lastUsedProvider === "github" && (
                  <div className="absolute -top-2 -right-2 bg-olive text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                    <FaClock size={10} />
                    <span>Last Used</span>
                  </div>
                )}
                <FaGithub size={20} />
                <span>
                  {isLoading === "github"
                    ? "Signing in..."
                    : "Continue with GitHub"}
                </span>
              </button>
            </div>

            {/* First-time / account info */}
            <div className="mt-8 p-4 bg-gradient-to-br from-olive/10 to-olive-hover/10 border border-link/30 rounded-xl">
              <p className="text-[rgb(var(--text-secondary))] text-sm text-center leading-relaxed">
                First sign-in creates an account from your provider&apos;s name,
                avatar, and email. Your public profile shows name and avatar
                only (not email).
              </p>
            </div>

            {/* Mobile intro */}
            <p className="md:hidden mt-6 pt-6 border-t border-[rgb(var(--border-color))] text-sm text-[rgb(var(--text-secondary))]">
              Submit corrections and help preserve classic GFWL titles.
            </p>
          </div>

          {/* Back to home link */}
          <div className="text-center mt-6">
            <BackLink />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SignIn() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-[rgb(var(--bg-primary))]">
          <div className="text-[rgb(var(--text-primary))]">Loading...</div>
        </div>
      }
    >
      <SignInContent />
    </Suspense>
  );
}
