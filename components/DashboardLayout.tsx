"use client";

import { useSession } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, ReactNode, useState } from "react";
import Link from "next/link";
import CountBadge from "@/components/CountBadge";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import { usePendingCounts } from "@/hooks/usePendingCounts";
import { useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";
import { FaBars, FaTimes } from "react-icons/fa";

interface DashboardLayoutProps {
  children: ReactNode;
  requireRole?: "user" | "openlive" | "reviewer" | "admin";
}

export default function DashboardLayout({
  children,
  requireRole,
}: DashboardLayoutProps) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  // Animate only after a click, not when the saved choice is applied on load
  const [animate, setAnimate] = useState(false);

  const role = session?.user?.role;
  const {
    corrections: pendingCount,
    games: pendingGameSubmissionsCount,
    faqs: pendingFaqSubmissionsCount,
  } = usePendingCounts(role === "reviewer" || role === "admin");
  const counts = {
    corrections: pendingCount,
    games: pendingGameSubmissionsCount,
    faqs: pendingFaqSubmissionsCount,
  };

  useEffect(() => {
    if (status === "unauthenticated") {
      const callbackUrl = encodeURIComponent(pathname);
      router.push(`/auth/signin?callbackUrl=${callbackUrl}`);
      return;
    }

    if (status === "authenticated" && session) {
      const userRole = session.user.role;
      if (userRole === "user") {
        router.push("/");
        return;
      }
    }
  }, [status, router, session, pathname]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileNavOpen]);

  if (status !== "loading" && !session) {
    return null;
  }

  if (requireRole && status === "authenticated" && session) {
    const userRole = session.user.role;
    const hasPermission =
      userRole === "admin" ||
      (requireRole === "reviewer" && userRole === "reviewer") ||
      (requireRole === "openlive" && userRole === "openlive") ||
      requireRole === "user";

    if (!hasPermission) {
      return (
        <div className="container mx-auto px-4 py-8">
          <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-6 text-center">
            <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))] mb-2">
              Access Denied
            </h1>
            <p className="text-[rgb(var(--text-secondary))] mb-4">
              You don&apos;t have permission to access this page.
            </p>
            <Link
              href="/dashboard"
              className="text-link hover:underline"
              prefetch={true}
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      );
    }
  }

  const sidebarProps = {
    role,
    pathname,
    loading: status === "loading",
    counts,
  };
  const slide = animate ? "duration-200 motion-reduce:transition-none" : "";

  return (
    <div className="min-h-screen flex bg-[rgb(var(--bg-dashboard))]">
      {/* Desktop / large tablet sidebar */}
      <aside
        className={`hidden lg:block fixed left-0 top-16 z-10 h-[calc(100dvh-4rem)] border-r border-[rgb(var(--border-color))] bg-[rgb(var(--bg-sidebar))] ${
          animate ? "transition-[width]" : ""
        } ${slide} ${collapsed ? "w-16" : "w-60"}`}
      >
        <DashboardSidebar
          {...sidebarProps}
          collapsed={collapsed}
          onToggle={() => {
            setAnimate(true);
            setCollapsed(!collapsed);
          }}
        />
      </aside>

      {/* Mobile dashboard nav */}
      <div className="lg:hidden fixed top-16 left-0 right-0 z-30 border-b border-[rgb(var(--border-color))] bg-[rgb(var(--bg-sidebar))]">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <button
            type="button"
            onClick={() => setMobileNavOpen((open) => !open)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[rgb(var(--text-primary))] hover:bg-[rgb(var(--bg-card))] focus:outline-none focus:ring-2 focus:ring-link/40 touch-manipulation"
            aria-expanded={mobileNavOpen}
            aria-label={
              mobileNavOpen ? "Close dashboard menu" : "Open dashboard menu"
            }
          >
            {mobileNavOpen ? <FaTimes size={16} /> : <FaBars size={16} />}
            Dashboard menu
          </button>
          {(pendingCount +
            pendingGameSubmissionsCount +
            pendingFaqSubmissionsCount) >
            0 && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex max-w-[55%] flex-col items-end gap-0.5 rounded-md px-2 py-1 text-right touch-manipulation"
              aria-label="Open dashboard menu to view pending queues"
            >
              <CountBadge
                id="dashboard-menu"
                count={
                  pendingCount +
                  pendingGameSubmissionsCount +
                  pendingFaqSubmissionsCount
                }
                className="bg-[rgb(var(--color-warning))] text-white text-xs font-semibold rounded-full min-w-[20px] h-5 inline-flex items-center justify-center px-1.5"
              />
              <span className="text-[10px] leading-tight text-[rgb(var(--text-muted))]">
                {[
                  pendingCount > 0
                    ? `${pendingCount} correction${pendingCount === 1 ? "" : "s"}`
                    : null,
                  pendingGameSubmissionsCount > 0
                    ? `${pendingGameSubmissionsCount} game${pendingGameSubmissionsCount === 1 ? "" : "s"}`
                    : null,
                  pendingFaqSubmissionsCount > 0
                    ? `${pendingFaqSubmissionsCount} FAQ`
                    : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </button>
          )}
        </div>
      </div>

      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <button
            type="button"
            className="absolute inset-0 modal-scrim"
            aria-label="Close dashboard menu"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="absolute top-16 left-0 bottom-0 w-[min(18rem,85vw)] overflow-hidden border-r border-[rgb(var(--border-color))] bg-[rgb(var(--bg-sidebar))] shadow-xl">
            <DashboardSidebar
              {...sidebarProps}
              touch
              onNavigate={() => setMobileNavOpen(false)}
            />
          </div>
        </div>
      )}

      <div
        className={`flex-1 flex flex-col min-w-0 ${
          animate ? "transition-[margin]" : ""
        } ${slide} ${collapsed ? "lg:ml-16" : "lg:ml-60"}`}
      >
        <div className="lg:hidden h-[3.75rem] flex-shrink-0" aria-hidden />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
