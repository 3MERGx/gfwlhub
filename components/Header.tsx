"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { FaBars, FaTimes } from "react-icons/fa";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import UserMenu from "./UserMenu";
import ThemeToggle from "./ThemeToggle";
import GameSearch from "./GameSearch";
import CountBadge from "./CountBadge";
import { safeLog } from "@/lib/security";

const DISCORD_INVITE = "https://discord.gg/PR75T8xMWS";

const NAV_LINKS = [
  {
    href: "/supported-games",
    label: "Games",
    title: "Browse GFWL games and their support status",
  },
  {
    href: "/download",
    label: "Activation Tool",
    title: "Get the GFWL Legacy 5x5 activation tool",
  },
  {
    href: "/faq",
    label: "FAQ",
    title: "Frequently asked questions",
  },
  {
    href: "/contact",
    label: "Communities",
    title: "Find game Discord and Reddit communities",
  },
  {
    href: "/leaderboard",
    label: "Leaderboard",
    title: "Community contributor leaderboard",
  },
] as const;

function NavLinkClass(active: boolean) {
  return active
    ? "text-nav-fg font-semibold"
    : "text-nav-fg/90 hover:text-nav-fg transition-colors";
}

const mobileNavItemClass =
  "block rounded-md px-3 py-2 -mx-1 hover:bg-nav-fg/10 transition-colors";

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { data: session } = useSession();
  const pathname = usePathname();
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingGameSubmissionsCount, setPendingGameSubmissionsCount] =
    useState(0);
  const [pendingFaqSubmissionsCount, setPendingFaqSubmissionsCount] =
    useState(0);

  const isStaff =
    session?.user?.role === "reviewer" || session?.user?.role === "admin";
  const totalPending =
    pendingCount + pendingGameSubmissionsCount + pendingFaqSubmissionsCount;

  const toggleMenu = () => setIsMenuOpen((open) => !open);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Fetch pending corrections count for reviewers and admins
  useEffect(() => {
    if (!session?.user?.id) return;
    const userRole = session.user.role;
    if (userRole !== "reviewer" && userRole !== "admin") return;

    let isMounted = true;
    let intervalId: NodeJS.Timeout | null = null;
    let debounceTimeout: NodeJS.Timeout | null = null;

    const fetchPendingCount = async () => {
      if (!isMounted) return;
      try {
        const response = await fetch("/api/corrections?status=pending");
        if (response.ok && isMounted) {
          const data = await response.json();
          setPendingCount(data.corrections?.length || 0);
        }
      } catch (error) {
        if (isMounted) {
          safeLog.error("Error fetching pending corrections count:", error);
        }
      }
    };

    fetchPendingCount();
    intervalId = setInterval(fetchPendingCount, 60000);

    const handleCorrectionsUpdated = () => {
      if (debounceTimeout) clearTimeout(debounceTimeout);
      debounceTimeout = setTimeout(() => {
        if (isMounted) fetchPendingCount();
      }, 500);
    };
    window.addEventListener("correctionsUpdated", handleCorrectionsUpdated);

    return () => {
      isMounted = false;
      if (intervalId) clearInterval(intervalId);
      if (debounceTimeout) clearTimeout(debounceTimeout);
      window.removeEventListener("correctionsUpdated", handleCorrectionsUpdated);
    };
  }, [session]);

  // Fetch pending game submissions count for reviewers and admins
  useEffect(() => {
    if (!session?.user?.id) return;
    const userRole = session.user.role;
    if (userRole !== "reviewer" && userRole !== "admin") return;

    let isMounted = true;
    let intervalId: NodeJS.Timeout | null = null;
    let debounceTimeout: NodeJS.Timeout | null = null;

    const fetchPendingGameSubmissionsCount = async () => {
      if (!isMounted) return;
      try {
        const response = await fetch("/api/game-submissions?status=pending");
        if (response.ok && isMounted) {
          const data = await response.json();
          setPendingGameSubmissionsCount(Array.isArray(data) ? data.length : 0);
        }
      } catch (error) {
        if (isMounted) {
          safeLog.error(
            "Error fetching pending game submissions count:",
            error
          );
        }
      }
    };

    fetchPendingGameSubmissionsCount();
    intervalId = setInterval(fetchPendingGameSubmissionsCount, 90000);

    const handleGameSubmissionsUpdated = () => {
      if (debounceTimeout) clearTimeout(debounceTimeout);
      debounceTimeout = setTimeout(() => {
        if (isMounted) fetchPendingGameSubmissionsCount();
      }, 500);
    };
    window.addEventListener(
      "gameSubmissionsUpdated",
      handleGameSubmissionsUpdated
    );

    return () => {
      isMounted = false;
      if (intervalId) clearInterval(intervalId);
      if (debounceTimeout) clearTimeout(debounceTimeout);
      window.removeEventListener(
        "gameSubmissionsUpdated",
        handleGameSubmissionsUpdated
      );
    };
  }, [session]);

  // Fetch pending FAQ submissions count for reviewers and admins
  useEffect(() => {
    if (!session?.user?.id) return;
    const userRole = session.user.role;
    if (userRole !== "reviewer" && userRole !== "admin") return;

    let isMounted = true;
    let intervalId: NodeJS.Timeout | null = null;
    let debounceTimeout: NodeJS.Timeout | null = null;

    const fetchPendingFaqSubmissionsCount = async () => {
      if (!isMounted) return;
      try {
        const response = await fetch("/api/faq-submissions?status=pending");
        if (response.ok && isMounted) {
          const data = await response.json();
          setPendingFaqSubmissionsCount(Array.isArray(data) ? data.length : 0);
        }
      } catch (error) {
        if (isMounted) {
          safeLog.error(
            "Error fetching pending FAQ submissions count:",
            error
          );
        }
      }
    };

    fetchPendingFaqSubmissionsCount();
    intervalId = setInterval(fetchPendingFaqSubmissionsCount, 60000);

    const handleFaqSubmissionsUpdated = () => {
      if (debounceTimeout) clearTimeout(debounceTimeout);
      debounceTimeout = setTimeout(() => {
        if (isMounted) fetchPendingFaqSubmissionsCount();
      }, 500);
    };
    window.addEventListener(
      "faqSubmissionsUpdated",
      handleFaqSubmissionsUpdated
    );

    return () => {
      isMounted = false;
      if (intervalId) clearInterval(intervalId);
      if (debounceTimeout) clearTimeout(debounceTimeout);
      window.removeEventListener(
        "faqSubmissionsUpdated",
        handleFaqSubmissionsUpdated
      );
    };
  }, [session]);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMenuOpen]);

  const pendingBadge = (id: string) => (
    <CountBadge
      id={id}
      count={totalPending}
      className="bg-orange-500 text-white text-xs font-bold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1.5"
    />
  );

  return (
    <header className="sticky top-0 z-50 bg-nav text-nav-fg shadow-md">
      <div className="container mx-auto px-4 min-w-0">
        <div className="relative flex justify-between items-center h-16 gap-3 min-w-0">
          <button
            type="button"
            className="relative z-10 xl:hidden text-nav-fg rounded-md p-1 focus:outline-none focus:ring-2 focus:ring-nav-fg focus:ring-offset-2 focus:ring-offset-nav"
            onClick={toggleMenu}
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
          >
            <span key={isMenuOpen ? "close" : "open"} className="animate-pop">
              {isMenuOpen ? <FaTimes size={24} /> : <FaBars size={24} />}
            </span>
          </button>

          <Link
            href="/"
            className="flex items-center shrink-0 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 xl:static xl:translate-x-0 xl:translate-y-0 rounded-md hover:opacity-90 transition-opacity"
          >
            <Image
              src="/GFWL _logo.png"
              alt="GFWL Hub"
              width={40}
              height={40}
              className="h-10 w-auto"
              priority
            />
            <span className="ml-2 text-xl font-bold">GFWL Hub</span>
          </Link>

          <nav className="hidden xl:flex items-center justify-center flex-1 gap-6">
            <ul className="flex items-center space-x-6">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={NavLinkClass(isActive(link.href))}
                    prefetch={true}
                    title={link.title}
                    aria-current={isActive(link.href) ? "page" : undefined}
                  >
                    <span className="nav-sweep">{link.label}</span>
                  </Link>
                </li>
              ))}
              {isStaff && (
                <li>
                  <Link
                    href="/dashboard"
                    className={`inline-flex items-center gap-2 ${NavLinkClass(
                      isActive("/dashboard")
                    )}`}
                    prefetch={true}
                    title="Reviewer and admin dashboard"
                    aria-current={
                      isActive("/dashboard") ? "page" : undefined
                    }
                  >
                    <span className="nav-sweep">Dashboard</span>
                    {pendingBadge("header")}
                  </Link>
                </li>
              )}
            </ul>
          </nav>

          <div className="hidden xl:flex items-center gap-3">
            <GameSearch
              variant="header"
              id="header-game-search"
            />
            <ThemeToggle />
            <UserMenu />
          </div>

          <div className="relative z-10 xl:hidden flex items-center gap-2">
            <UserMenu />
          </div>
        </div>
      </div>

      {isMenuOpen && (
        <div className="xl:hidden fixed inset-0 top-16 z-40 animate-fade-in">
          <button
            type="button"
            className="absolute inset-0 modal-scrim"
            aria-label="Close menu"
            onClick={() => setIsMenuOpen(false)}
          />
          <div className="relative max-h-[calc(100dvh-4rem)] overflow-x-hidden overflow-y-auto bg-nav py-4 shadow-lg">
            <nav className="container mx-auto px-4 min-w-0">
              <div className="mb-4 min-w-0">
                <GameSearch
                  variant="header"
                  id="mobile-game-search"
                  className="w-full"
                  fullWidth
                  onNavigate={() => setIsMenuOpen(false)}
                />
              </div>
              <ul className="space-y-1">
                {NAV_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={`${mobileNavItemClass} ${NavLinkClass(
                        isActive(link.href)
                      )}`}
                      onClick={() => setIsMenuOpen(false)}
                      title={link.title}
                      aria-current={isActive(link.href) ? "page" : undefined}
                    >
                      <span className="nav-sweep">{link.label}</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href={DISCORD_INVITE}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${mobileNavItemClass} text-nav-fg/85 hover:text-nav-fg`}
                    onClick={() => setIsMenuOpen(false)}
                    title="Join the GFWL Hub Discord"
                  >
                    <span className="nav-sweep">Join Discord</span>
                  </Link>
                </li>
                {isStaff && (
                  <>
                    <li className="my-2 border-t border-nav-fg/20" />
                    <li>
                      <Link
                        href="/dashboard"
                        className={`${mobileNavItemClass} flex items-center gap-2 ${NavLinkClass(
                          isActive("/dashboard")
                        )}`}
                        onClick={() => setIsMenuOpen(false)}
                        title="Reviewer and admin dashboard"
                        aria-current={
                          isActive("/dashboard") ? "page" : undefined
                        }
                      >
                        <span className="nav-sweep">Dashboard</span>
                        {pendingBadge("header-menu")}
                      </Link>
                    </li>
                  </>
                )}
                <li className="my-2 border-t border-nav-fg/20" />
                <li>
                  <ThemeToggle
                    label="Theme"
                    className="-mx-1 px-3 py-2"
                  />
                </li>
              </ul>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
