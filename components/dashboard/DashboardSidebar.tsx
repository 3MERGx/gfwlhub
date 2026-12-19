"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FaAngleDoubleLeft,
  FaAngleDoubleRight,
  FaArrowLeft,
  FaBroadcastTower,
  FaClock,
  FaGamepad,
  FaHistory,
  FaHome,
  FaPlus,
  FaQuestionCircle,
  FaUserCheck,
  FaUsers,
  FaUserShield,
} from "react-icons/fa";
import CountBadge from "@/components/CountBadge";
import type { QueueKey } from "@/hooks/usePendingCounts";

interface NavItem {
  href: string;
  icon: typeof FaHome;
  label: string;
  roles: string[];
  queue?: QueueKey;
}

const STAFF = ["reviewer", "admin"];
const ADMIN = ["admin"];

const NAV_GROUPS: { label?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/dashboard", icon: FaHome, label: "Dashboard", roles: STAFF },
    ],
  },
  {
    label: "Review",
    items: [
      { href: "/dashboard/submissions", icon: FaClock, label: "Corrections", roles: STAFF, queue: "corrections" },
      { href: "/dashboard/game-submissions", icon: FaPlus, label: "Game Submissions", roles: STAFF, queue: "games" },
      { href: "/dashboard/faq-submissions", icon: FaQuestionCircle, label: "FAQ Submissions", roles: STAFF, queue: "faqs" },
      { href: "/dashboard/reviewer-applications", icon: FaUserCheck, label: "Reviewer Applications", roles: ADMIN },
    ],
  },
  {
    label: "Manage",
    items: [
      { href: "/dashboard/users", icon: FaUsers, label: "Users", roles: ADMIN },
      { href: "/dashboard/games", icon: FaGamepad, label: "Games", roles: ADMIN },
      { href: "/openlive/manage", icon: FaBroadcastTower, label: "OpenLIVE Status", roles: ["openlive", "admin"] },
    ],
  },
  {
    label: "Logs",
    items: [
      { href: "/dashboard/audit", icon: FaHistory, label: "Audit Log", roles: ADMIN },
      { href: "/dashboard/moderation", icon: FaUserShield, label: "Moderation Log", roles: ADMIN },
    ],
  },
];

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  reviewer: "Reviewer",
  openlive: "OpenLIVE developer",
};

interface DashboardSidebarProps {
  role?: string;
  pathname: string;
  loading: boolean;
  counts: Record<QueueKey, number>;
  /** Icon-only rail (desktop) */
  collapsed?: boolean;
  /** Shows the collapse button when given */
  onToggle?: () => void;
  onNavigate?: () => void;
  /** Taller rows for the touch drawer */
  touch?: boolean;
}

export default function DashboardSidebar({
  role,
  pathname,
  loading,
  counts,
  collapsed = false,
  onToggle,
  onNavigate,
  touch = false,
}: DashboardSidebarProps) {
  // Labels for the icon rail. Positioned on the viewport so the scrolling list
  // can't clip them.
  const [tip, setTip] = useState<{ text: string; top: number } | null>(null);
  const showTip = (text: string, element: HTMLElement) => {
    if (!collapsed) return;
    const box = element.getBoundingClientRect();
    setTip({ text, top: box.top + box.height / 2 });
  };
  const hideTip = () => setTip(null);
  const tipProps = (text: string) => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => showTip(text, e.currentTarget),
    onFocus: (e: React.FocusEvent<HTMLElement>) => showTip(text, e.currentTarget),
    onMouseLeave: hideTip,
    onBlur: hideTip,
  });

  // Rows tighten on short screens so the whole list stays in view
  const row = `group relative flex items-center gap-3 rounded-md text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-link ${
    touch ? "h-11" : "h-9 [@media(max-height:760px)]:h-8"
  } ${collapsed ? "justify-center px-0" : "px-3"}`;
  // The tint shows in both themes; the icon grows a little so the hover reads
  // even on the narrow rail
  const idle =
    "text-[rgb(var(--text-secondary))] hover:bg-[rgba(var(--color-primary),0.12)] hover:text-[rgb(var(--text-primary))]";
  const iconMotion =
    "flex-shrink-0 transition-transform duration-150 group-hover:scale-125 motion-reduce:transform-none motion-reduce:transition-none";

  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => role && item.roles.includes(role)),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="flex h-full flex-col">
      <div
        className={`flex h-14 flex-shrink-0 items-center gap-2 border-b border-[rgb(var(--border-color))] ${
          collapsed ? "justify-center px-2" : "justify-between pl-5 pr-2"
        }`}
      >
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <h2 className="truncate text-base font-semibold text-[rgb(var(--text-primary))]">
              Dashboard
            </h2>
            <p className="truncate text-xs text-[rgb(var(--text-muted))]">
              {role ? ROLE_LABELS[role] : "\u00a0"}
            </p>
          </div>
        )}
        {onToggle && (
          <button
            type="button"
            onClick={() => {
              hideTip();
              onToggle();
            }}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            {...tipProps("Expand sidebar")}
            className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-link ${idle}`}
          >
            {collapsed ? <FaAngleDoubleRight size={14} /> : <FaAngleDoubleLeft size={14} />}
          </button>
        )}
      </div>

      <nav
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-2"
        aria-label="Dashboard"
        onScroll={hideTip}
      >
        {loading ? (
          <div className="space-y-2" aria-hidden>
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-9 animate-pulse rounded-md bg-[rgb(var(--bg-card))]" />
            ))}
          </div>
        ) : (
          groups.map((group, index) => (
            <div key={group.label ?? "top"}>
              {index > 0 &&
                (collapsed || !group.label ? (
                  <hr className="mx-2 my-2 border-[rgb(var(--border-color))]" />
                ) : (
                  <p className="px-3 pb-1 pt-3 text-xs text-[rgb(var(--text-muted))] [@media(max-height:760px)]:pt-2">
                    {group.label}
                  </p>
                ))}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  const count = item.queue ? counts[item.queue] : 0;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => {
                          hideTip();
                          onNavigate?.();
                        }}
                        aria-current={active ? "page" : undefined}
                        {...tipProps(count > 0 ? `${item.label} (${count})` : item.label)}
                        className={`${row} ${
                          active
                            ? "bg-[rgba(var(--color-primary),0.24)] text-[rgb(var(--text-primary))]"
                            : idle
                        }`}
                      >
                        <Icon size={16} className={`${iconMotion} ${active ? "text-link" : "group-hover:text-link"}`} aria-hidden />
                        <span className={collapsed ? "sr-only" : "truncate"}>{item.label}</span>
                        <CountBadge
                          id={item.href}
                          count={count}
                          className={`flex items-center justify-center rounded-full bg-[rgb(var(--color-warning))] font-semibold text-white ${
                            collapsed
                              ? "absolute right-0.5 top-0 h-4 min-w-[16px] px-1 text-[10px]"
                              : "ml-auto h-5 min-w-[20px] px-1.5 text-[11px]"
                          }`}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </nav>

      <div className="flex-shrink-0 border-t border-[rgb(var(--border-color))] p-2">
        <Link href="/" {...tipProps("Back to site")} className={`${row} ${idle}`}>
          <FaArrowLeft size={14} className={`${iconMotion} group-hover:text-link`} aria-hidden />
          <span className={collapsed ? "sr-only" : "truncate"}>Back to site</span>
        </Link>
      </div>

      {collapsed && tip && (
        <div
          role="presentation"
          className="pointer-events-none fixed left-[4.5rem] z-50 -translate-y-1/2 whitespace-nowrap rounded-md border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] px-2.5 py-1.5 text-xs font-medium text-[rgb(var(--text-primary))] shadow-lg"
          style={{ top: tip.top }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}
