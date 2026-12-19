"use client";

import { useState, useRef, useEffect } from "react";
import { useSession, signOut } from "next-auth/react";
import { useSessionSigningOut } from "@/hooks/useSessionSigningOut";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  FaUser,
  FaSignOutAlt,
  FaTachometerAlt,
  FaCog,
  FaChevronDown,
  FaSignInAlt,
  FaUserShield,
  FaUserCheck,
  FaBroadcastTower,
} from "react-icons/fa";
import { isAccountActive } from "@/lib/account-status";

export default function UserMenu() {
  const { data: session, status } = useSession();
  const signingOut = useSessionSigningOut();
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const sessionInvalid = Boolean(session?.error) || signingOut;

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (sessionInvalid) setIsOpen(false);
  }, [sessionInvalid]);

  // Loading state — don't keep a skeleton up during forced sign-out
  if (status === "loading" && !sessionInvalid) {
    return (
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-gray-700 animate-pulse" />
      </div>
    );
  }

  // Not signed in (or session already ending due to inactivity / invalidation)
  if (!session || sessionInvalid) {
    const handleSignInClick = () => {
      // Store current pathname in localStorage BEFORE navigation
      if (typeof window !== "undefined" && pathname) {
        try {
          localStorage.setItem("gfwl_callback_url", pathname);
        } catch {
          // localStorage might be unavailable, continue anyway
        }
      }
      // Navigate to sign-in page with callbackUrl in URL
      const callbackUrl = pathname ? encodeURIComponent(pathname) : "";
      router.push(`/auth/signin${callbackUrl ? `?callbackUrl=${callbackUrl}` : ""}`);
    };
    
    return (
      <button
        onClick={handleSignInClick}
        className="flex items-center gap-2 bg-nav-fg text-[#232529] hover:bg-white px-4 py-2 rounded-md font-medium transition-colors"
      >
        <FaSignInAlt />
        <span className="hidden sm:inline">Sign In</span>
      </button>
    );
  }

  // Get role icon
  const getRoleIcon = () => {
    if (session.user.role === "admin") {
      return <FaUserShield className="text-red-400" size={12} />;
    }
    if (session.user.role === "reviewer") {
      return <FaUserCheck className="text-blue-400" size={12} />;
    }
    if (session.user.role === "openlive") {
      return <FaBroadcastTower className="text-emerald-400" size={12} />;
    }
    return null;
  };

  // Get user initials for avatar fallback
  const getInitials = () => {
    const name = session.user.name || session.user.email || "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Avatar Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 rounded-full group focus:outline-none focus-visible:ring-2 focus-visible:ring-nav-fg"
        aria-label={`Account menu for ${session.user.name || "user"}`}
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        {/* Avatar */}
        <div className="relative">
          {session.user.image ? (
            <Image
              src={session.user.image}
              alt={session.user.name || "User"}
              width={40}
              height={40}
              className="w-10 h-10 rounded-full border-2 border-nav-fg/30 group-hover:border-nav-fg/60 transition-colors object-cover"
              unoptimized
              onError={(e) => {
                // Fallback to initials if image fails to load
                const target = e.target as HTMLImageElement;
                target.style.display = "none";
                if (target.nextElementSibling) {
                  (target.nextElementSibling as HTMLElement).style.display =
                    "flex";
                }
              }}
            />
          ) : null}
          <div
            className="w-10 h-10 rounded-full bg-[#232529] border-2 border-nav-fg/30 group-hover:border-nav-fg/60 transition-colors flex items-center justify-center text-white font-semibold text-sm"
            style={{ display: session.user.image ? "none" : "flex" }}
          >
            {getInitials()}
          </div>
          {/* Role Badge */}
          {getRoleIcon() && (
            <div className="absolute -bottom-1 -right-1 bg-[#232529] rounded-full p-1 border-2 border-nav">
              {getRoleIcon()}
            </div>
          )}
        </div>

        {/* Chevron (desktop only) */}
        <FaChevronDown
          className={`hidden md:block text-nav-fg transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          size={12}
          aria-hidden
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-[rgb(var(--bg-card))] rounded-lg shadow-xl border border-[rgb(var(--border-color))] py-2 z-50 animate-menu">
          {/* User Info */}
          <div className="px-4 py-3 border-b border-[rgb(var(--border-color))]">
            <p className="text-[rgb(var(--text-primary))] font-medium truncate">
              {session.user.name}
            </p>

            {session.user.role && (
              <div className="mt-2 flex items-center gap-2">
                {getRoleIcon()}
                <span className="text-xs text-[rgb(var(--text-secondary))] capitalize">
                  {session.user.role === "openlive"
                    ? "OpenLIVE developer"
                    : session.user.role}
                </span>
              </div>
            )}
          </div>

          {/* Menu Items */}
          <div className="py-2">
            {(session.user.role === "reviewer" ||
              session.user.role === "admin") &&
              isAccountActive(session.user.status) && (
              <Link
                href="/dashboard"
                className="flex items-center gap-3 px-4 py-2 text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-card-alt))] hover:text-[rgb(var(--text-primary))] transition-colors"
                onClick={() => setIsOpen(false)}
                prefetch={true}
                aria-label="Go to dashboard"
              >
                <FaTachometerAlt size={16} />
                <span>Dashboard</span>
              </Link>
            )}

            {(session.user.role === "openlive" ||
              session.user.role === "admin") &&
              isAccountActive(session.user.status) && (
              <Link
                href="/openlive/manage"
                className="flex items-center gap-3 px-4 py-2 text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-card-alt))] hover:text-[rgb(var(--text-primary))] transition-colors"
                onClick={() => setIsOpen(false)}
                prefetch={false}
              >
                <FaBroadcastTower size={16} />
                <span>OpenLIVE status</span>
              </Link>
            )}

            <Link
              href={`/profile/${session.user.id}`}
              className="flex items-center gap-3 px-4 py-2 text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-card-alt))] hover:text-[rgb(var(--text-primary))] transition-colors"
              onClick={() => setIsOpen(false)}
              prefetch={true}
              aria-label="View your profile"
            >
              <FaUser size={16} />
              <span>Profile</span>
            </Link>

            <Link
              href="/settings"
              className="flex items-center gap-3 px-4 py-2 text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-card-alt))] hover:text-[rgb(var(--text-primary))] transition-colors"
              onClick={() => setIsOpen(false)}
              prefetch={true}
              aria-label="Go to settings"
            >
              <FaCog size={16} />
              <span>Settings</span>
            </Link>

            {/* Show "Become a Reviewer" link for regular users */}
            {session.user.role === "user" && (
              <Link
                href="/become-reviewer"
                className="flex items-center gap-3 px-4 py-2 text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-card-alt))] hover:text-[rgb(var(--text-primary))] transition-colors"
                onClick={() => setIsOpen(false)}
                prefetch={false}
                aria-label="Apply to become a reviewer"
              >
                <FaUserCheck size={16} />
                <span>Become a Reviewer</span>
              </Link>
            )}
          </div>

          {/* Sign Out */}
          <div className="border-t border-[rgb(var(--border-color))] pt-2">
            <button
              onClick={async () => {
                setIsOpen(false); // Close dropdown immediately
                // Keep user on current page when signing out (professional UX)
                // Only redirect if on a protected page (dashboard)
                const currentPath = pathname || (typeof window !== "undefined" ? window.location.pathname : "/");
                const redirectUrl = currentPath.startsWith("/dashboard") ? "/" : currentPath;
                
                // Sign out without redirect, then manually redirect to keep user on same page
                // Use router.replace() instead of push() to avoid adding to history
                // and to prevent multiple redirect callback calls
                await signOut({ redirect: false });
                // Use replace instead of push to avoid history entry and reduce redirect calls
                router.replace(redirectUrl);
              }}
              className="flex items-center gap-3 px-4 py-2 text-red-500 dark:text-red-400 hover:bg-[rgb(var(--bg-card-alt))] hover:text-red-600 dark:hover:text-red-300 transition-colors w-full"
            >
              <FaSignOutAlt size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
