"use client";

import { useSession } from "next-auth/react";
import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { safeLog } from "@/lib/security";
import UserAvatar from "@/components/UserAvatar";
import StatusPill from "@/components/dashboard/StatusPill";
import {
  getFieldDisplayName,
  getCorrectionStatusLabel,
} from "@/lib/field-display";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FaUser,
  FaCalendar,
  FaUserShield,
  FaCheckCircle,
  FaTimesCircle,
  FaEdit,
  FaUserCheck,
  FaBroadcastTower,
  FaClock,
  FaGamepad,
  FaChevronRight,
  FaEye,
  FaCog,
  FaFilter,
} from "react-icons/fa";
import CorrectionValueDiff, {
  formatCorrectionValue,
} from "@/components/CorrectionValueDiff";
import BackLink from "@/components/BackLink";
import {
  accountColumnClass,
  accountPageClass,
  sectionClass,
  sectionHeadingClass,
} from "@/components/AccountPage";
import { usePusherChannel } from "@/hooks/usePusherChannel";
import { PUSHER_EVENTS } from "@/lib/pusher-client";
import CountUp from "@/components/motion/CountUp";

interface User {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  role: "user" | "openlive" | "reviewer" | "admin";
  status?: "active" | "suspended" | "restricted" | "blocked" | "deleted";
  provider?: "github" | "discord" | "google";
  submissionsCount?: number;
  approvedCount?: number;
  rejectedCount?: number;
  supersededCount?: number;
  createdAt: Date;
  deletedAt?: Date;
  lastLoginAt?: Date;
  settings?: {
    publicProfile?: boolean;
    showStatistics?: boolean;
  };
}

interface Correction {
  id: string;
  gameId: string;
  gameSlug: string;
  gameTitle: string;
  field: string;
  oldValue?: string | number | boolean | string[] | null;
  newValue?: string | number | boolean | string[] | null;
  /** What was applied instead, when a reviewer edited it */
  finalValue?: string | number | boolean | string[] | null;
  status: "pending" | "approved" | "rejected" | "modified" | "superseded";
  submittedAt: Date;
  reviewedAt?: Date;
  reviewNotes?: string;
}

interface GameSubmission {
  id: string;
  gameSlug: string;
  gameTitle: string;
  status: "pending" | "approved" | "rejected" | "superseded";
  submittedAt: Date;
  reviewedAt?: Date;
  reviewNotes?: string;
  removedFields?: string[];
}

// Union type for display
type Submission = (Correction & { type: "correction" }) | (GameSubmission & { type: "gameSubmission" });

type SubmissionStatus = "pending" | "approved" | "rejected" | "modified" | "superseded";
const STATUS_DISPLAY_ORDER: SubmissionStatus[] = ["pending", "approved", "rejected", "modified", "superseded"];
const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  modified: "Approved with edits",
  superseded: "Superseded",
};

const ROLE_BADGES = {
  admin: { label: "Admin", Icon: FaUserShield, tone: "text-red-500" },
  reviewer: { label: "Reviewer", Icon: FaUserCheck, tone: "text-blue-500" },
  openlive: {
    label: "OpenLIVE developer",
    Icon: FaBroadcastTower,
    tone: "text-emerald-500",
  },
};

export default function ProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { data: session, status } = useSession();
  const resolvedParams = use(params);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [allSubmissions, setAllSubmissions] = useState<Submission[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  // Set by the server according to who is looking
  const [activityHidden, setActivityHidden] = useState(false);
  const [approvedOnly, setApprovedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profileForbidden, setProfileForbidden] = useState(false);
  const [submissionsLoading, setSubmissionsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [typeFilter, setTypeFilter] = useState<"all" | "correction" | "gameSubmission">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  usePusherChannel(PUSHER_EVENTS.USERS_UPDATED, () => {
    setRefreshTrigger((t) => t + 1);
  });
  usePusherChannel(PUSHER_EVENTS.SUBMISSIONS_UPDATED, () => {
    setRefreshTrigger((t) => t + 1);
  });
  usePusherChannel(PUSHER_EVENTS.GAME_SUBMISSIONS_UPDATED, () => {
    setRefreshTrigger((t) => t + 1);
  });

  useEffect(() => {
    const onFocus = () => setRefreshTrigger((t) => t + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  useEffect(() => {
    let isMounted = true; // Prevent state updates if component unmounts

    const fetchUser = async () => {
      try {
        const response = await fetch(
          `/api/users/${resolvedParams.id}?_t=${Date.now()}`,
          { cache: "no-store" }
        );
        if (response.status === 429) {
          // Rate limited - retry after a delay
          safeLog.warn("Rate limited, retrying user fetch after delay...");
          setTimeout(() => {
            if (isMounted) fetchUser();
          }, 2000);
          return;
        }
        if (response.status === 403) {
          if (isMounted) {
            setProfileForbidden(true);
            setProfileUser(null);
          }
          return;
        }
        if (response.ok) {
          const data = await response.json();
          if (isMounted) {
            setProfileForbidden(false);
            setProfileUser(data);
          }
        }
      } catch (error) {
        safeLog.error("Error fetching user:", error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    const fetchSubmissions = async () => {
      try {
        const response = await fetch(
          `/api/users/${resolvedParams.id}/activity?_t=${Date.now()}`,
          { cache: "no-store" }
        );

        // Handle rate limiting with retry
        if (response.status === 429) {
          safeLog.warn("Rate limited, retrying submissions fetch after delay...");
          setTimeout(() => {
            if (isMounted) fetchSubmissions();
          }, 2000);
          return;
        }
        if (!response.ok) return;

        const data = await response.json();
        const allSubs: Submission[] = [
          ...data.corrections.map((c: Correction) => ({
            ...c,
            type: "correction" as const,
          })),
          ...data.gameSubmissions.map((gs: GameSubmission) => ({
            ...gs,
            type: "gameSubmission" as const,
          })),
        ];

        if (isMounted) {
          // Sort by submittedAt (most recent first)
          allSubs.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
          setAllSubmissions(allSubs);
          setPendingCount(data.pendingCount);
          setActivityHidden(data.hidden);
          setApprovedOnly(data.approvedOnly);
        }
      } catch (error) {
        safeLog.error("Error fetching submissions:", error);
      } finally {
        if (isMounted) {
          setSubmissionsLoading(false);
        }
      }
    };

    if (resolvedParams.id) {
      fetchUser();
      fetchSubmissions();
      if (session?.user.id === resolvedParams.id) {
        setIsOwnProfile(true);
      }
    }

    return () => {
      isMounted = false; // Cleanup on unmount
    };
  }, [session, resolvedParams.id, refreshTrigger]);

  // Name the browser tab after the person
  const profileName = profileUser?.name;
  useEffect(() => {
    if (!profileName) return;
    const previous = document.title;
    document.title = `${profileName} | GFWL Hub`;
    return () => {
      document.title = previous;
    };
  }, [profileName]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, statusFilter]);

  // Submissions filtered by type only (used to derive available statuses)
  const submissionsByType = useMemo(
    () =>
      allSubmissions.filter((s) =>
        typeFilter === "all" ? true : s.type === typeFilter
      ),
    [allSubmissions, typeFilter]
  );

  // Unique statuses present in current data (respecting type filter), in display order
  const availableStatuses = useMemo(() => {
    const set = new Set(submissionsByType.map((s) => s.status));
    return STATUS_DISPLAY_ORDER.filter((status) => set.has(status));
  }, [submissionsByType]);

  // Reset status filter when selected value is no longer in the available list
  useEffect(() => {
    if (statusFilter !== "all" && !(availableStatuses as readonly string[]).includes(statusFilter)) {
      setStatusFilter("all");
    }
  }, [statusFilter, availableStatuses]);

  if (status === "loading" || loading) {
    return (
      <div
        className="container mx-auto px-4 py-8"
        aria-live="polite"
        aria-busy="true"
        aria-label="Loading profile"
      >
        <div className="max-w-4xl mx-auto">
          <div className="bg-[rgb(var(--bg-card))] rounded-lg p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-link mx-auto" aria-hidden="true" />
            <p className="text-[rgb(var(--text-secondary))] mt-4">
              Loading profile...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Check if profile is deleted
  if (profileUser?.status === "deleted") {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-[rgb(var(--bg-card))] rounded-lg p-12 text-center border-2 border-red-900/30">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-red-900/20 mb-6">
              <FaUser size={36} className="text-red-400" />
            </div>
            <h1 className="text-3xl font-bold text-[rgb(var(--text-primary))] mb-3">
              Account Deleted
            </h1>
            <p className="text-[rgb(var(--text-secondary))] text-lg mb-2">
              This user has deleted their account.
            </p>
            {profileUser.deletedAt && (
              <p className="text-[rgb(var(--text-muted))] text-sm">
                Deleted on{" "}
                {new Date(profileUser.deletedAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            )}
            <Link
              href="/"
              className="inline-block mt-8 px-6 py-3 bg-olive hover:bg-olive-hover text-white rounded-lg transition-colors font-medium"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-[rgb(var(--bg-card))] rounded-lg p-8 text-center">
            <p className="text-[rgb(var(--text-secondary))]">
              Please sign in to view profiles.
            </p>
            <Link
              href="/auth/signin"
              className="mt-4 inline-block px-4 py-2 bg-olive text-white rounded-lg hover:bg-olive-hover transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (profileForbidden) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-[rgb(var(--bg-card))] rounded-lg p-8 text-center">
            <p className="text-[rgb(var(--text-secondary))]">
              This profile is private.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block px-4 py-2 bg-olive text-white rounded-lg hover:bg-olive-hover transition-colors"
            >
              Go Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profileUser) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-[rgb(var(--bg-card))] rounded-lg p-8 text-center">
            <p className="text-[rgb(var(--text-secondary))]">User not found.</p>
            <Link
              href="/"
              className="mt-4 inline-block px-4 py-2 bg-olive text-white rounded-lg hover:bg-olive-hover transition-colors"
            >
              Go Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const roleBadge =
    profileUser.role === "user" ? null : ROLE_BADGES[profileUser.role];

  // Calculate approval rate excluding pending submissions
  // Only count approved + rejected in denominator
  const reviewedCount =
    (profileUser.approvedCount ?? 0) + (profileUser.rejectedCount ?? 0);
  const approvalRate =
    reviewedCount > 0
      ? (((profileUser.approvedCount ?? 0) / reviewedCount) * 100).toFixed(1)
      : "0.0";

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatDateTime = (date: Date | string) => {
    return new Date(date).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Filter submissions by type and status
  const filteredSubmissions = allSubmissions.filter((s) => {
    if (typeFilter !== "all" && s.type !== typeFilter) return false;
    if (statusFilter !== "all" && s.status !== statusFilter) return false;
    return true;
  });

  // Pagination uses filtered list; reset to page 1 when filters change is handled in filter onChange
  const totalPages = Math.ceil(filteredSubmissions.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedSubmissions = filteredSubmissions.slice(startIndex, endIndex);

  return (
    <div className={accountPageClass}>
      <div className={accountColumnClass}>
        <BackLink />

        <div className={`${sectionClass} mb-5`}>
          <div className="flex items-start gap-3 sm:gap-4">
            <UserAvatar
              name={profileUser.name || profileUser.email || "User"}
              src={profileUser.avatar}
              size={72}
              className="ring-2 ring-[rgb(var(--border-color))]"
            />
            <div className="min-w-0 flex-1 self-center">
              <h1 className="text-xl sm:text-2xl font-bold break-words text-[rgb(var(--text-primary))]">
                {profileUser.name}
              </h1>
              {(roleBadge ||
                (profileUser.status && profileUser.status !== "active")) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {roleBadge && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] px-2 py-1 text-xs font-medium text-[rgb(var(--text-primary))]">
                      <roleBadge.Icon className={roleBadge.tone} size={14} aria-hidden />
                      {roleBadge.label}
                    </span>
                  )}
                  {profileUser.status && profileUser.status !== "active" && (
                    <StatusPill status={profileUser.status} />
                  )}
                </div>
              )}
            </div>
            {isOwnProfile && session?.user?.id ? (
              <Link
                href="/settings"
                aria-label="Settings"
                className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-[rgb(var(--border-color))] text-sm font-medium text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] hover:bg-[rgb(var(--bg-card-alt))] transition-colors sm:px-3"
              >
                <FaCog size={15} aria-hidden />
                <span className="hidden sm:inline">Settings</span>
              </Link>
            ) : null}
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[rgb(var(--border-color))] pt-3 sm:flex sm:gap-10">
            {[
              { label: "Member since", value: profileUser.createdAt, Icon: FaCalendar },
              { label: "Last login", value: profileUser.lastLoginAt, Icon: FaClock },
            ].map(({ label, value, Icon }) =>
              value ? (
                <div key={label}>
                  <dt className="flex items-center gap-1.5 text-xs text-[rgb(var(--text-secondary))]">
                    <Icon size={11} aria-hidden />
                    {label}
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-[rgb(var(--text-primary))]">
                    {formatDate(value)}
                  </dd>
                </div>
              ) : null
            )}
          </dl>
        </div>

        {typeof profileUser.submissionsCount === "number" && (
        <div className={`${sectionClass} mb-5`}>
          <h2 className={sectionHeadingClass}>Contributions</h2>

          <div className={`grid grid-cols-2 gap-3 mb-4 ${profileUser.supersededCount ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
            <div className="bg-[rgb(var(--bg-card-alt))] p-3 rounded-lg">
              <p className="text-[rgb(var(--text-secondary))] text-xs mb-1">
                Submissions
              </p>
              <p className="text-xl font-bold text-[rgb(var(--text-primary))]">
                <CountUp value={profileUser.submissionsCount} />
              </p>
            </div>
            <div className="bg-[rgb(var(--bg-card-alt))] p-3 rounded-lg">
              <p className="text-[rgb(var(--text-secondary))] text-xs mb-1 inline-flex items-center gap-1.5">
                <FaCheckCircle className="text-link" size={12} />
                Approved
              </p>
              <p className="text-xl font-bold text-link">
                <CountUp value={profileUser.approvedCount ?? 0} />
              </p>
            </div>
            <div className="bg-[rgb(var(--bg-card-alt))] p-3 rounded-lg">
              <p className="text-[rgb(var(--text-secondary))] text-xs mb-1 inline-flex items-center gap-1.5">
                <FaTimesCircle className="text-[rgb(var(--color-danger))]" size={12} />
                Rejected
              </p>
              <p className="text-xl font-bold text-[rgb(var(--color-danger))]">
                <CountUp value={profileUser.rejectedCount ?? 0} />
              </p>
            </div>
            <div className="bg-[rgb(var(--bg-card-alt))] p-3 rounded-lg">
              <p className="text-[rgb(var(--text-secondary))] text-xs mb-1 inline-flex items-center gap-1.5">
                <FaClock size={12} />
                Pending
              </p>
              <p className="text-xl font-bold text-[rgb(var(--text-primary))]">
                <CountUp value={pendingCount} />
              </p>
            </div>
            {profileUser.supersededCount ? (
              <div className="bg-[rgb(var(--bg-card-alt))] p-3 rounded-lg">
                <p className="text-[rgb(var(--text-secondary))] text-xs mb-1">
                  Superseded
                </p>
                <p className="text-xl font-bold text-[rgb(var(--text-primary))]">
                  <CountUp value={profileUser.supersededCount} />
                </p>
              </div>
            ) : null}
          </div>

          {profileUser.supersededCount ? (
            <p className="text-xs text-[rgb(var(--text-secondary))] mb-4">
              Superseded means another approved submission already covered it, or
              a newer one replaced it. It doesn&apos;t count against the approval
              rate.
            </p>
          ) : null}

          {reviewedCount > 0 && (
            <div className="pt-3 border-t border-[rgb(var(--border-color))]">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[rgb(var(--text-secondary))] text-sm">
                  Approval rate
                </p>
                <span className="text-[rgb(var(--text-primary))] font-bold">
                  {approvalRate}%
                </span>
              </div>
              <div className="bg-[rgb(var(--bg-card-alt))] rounded-full h-2 overflow-hidden">
                <div
                  className={`animate-fill h-full ${
                    parseFloat(approvalRate) >= 75
                      ? "bg-[rgb(var(--color-primary))]"
                      : parseFloat(approvalRate) >= 50
                      ? "bg-[rgb(var(--color-warning))]"
                      : "bg-[rgb(var(--color-danger))]"
                  }`}
                  style={{ width: `${approvalRate}%` }}
                />
              </div>
            </div>
          )}
        </div>
        )}

        {/* Recent Submissions */}
        {(profileUser.submissionsCount ?? 0) > 0 &&
          (() => {
            const showStatistics = profileUser.settings?.showStatistics ?? true;

            return (
              <div className={sectionClass}>
                <h2 className={sectionHeadingClass}>Recent activity</h2>

                {activityHidden ? (
                  <div className="text-center py-8">
                    <FaEye
                      className="mx-auto text-[rgb(var(--text-muted))] mb-4"
                      size={32}
                    />
                    <p className="text-[rgb(var(--text-secondary))] mb-2">
                      Recent activity is hidden by this user
                    </p>
                    <p className="text-[rgb(var(--text-muted))] text-sm">
                      This user has chosen to keep their activity private.
                    </p>
                  </div>
                ) : (
                  <>
                    {!showStatistics && isOwnProfile && (
                      <div className="mb-6 p-4 bg-yellow-900/20 border border-yellow-500/30 rounded-lg">
                        <div className="flex items-start gap-2">
                          <FaEye className="text-yellow-400 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-yellow-400 text-sm font-medium mb-1">
                              Activity Hidden to Others
                            </p>
                            <p className="text-gray-300 text-xs">
                              Your recent activity is hidden from other users
                              and reviewers, though your totals still show.
                              Admins can still see it. You can change this in
                              your{" "}
                              <Link
                                href="/settings"
                                className="text-link hover:underline"
                              >
                                settings
                              </Link>
                              .
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {submissionsLoading ? (
                      <div className="text-center py-8" aria-live="polite" aria-busy="true">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-link mx-auto" aria-hidden="true" />
                        <p className="text-gray-400 mt-4 text-sm">
                          Loading submissions...
                        </p>
                      </div>
                    ) : allSubmissions.length === 0 ? (
                      <div className="text-center py-8">
                        <FaEdit
                          className="mx-auto text-gray-600 mb-4"
                          size={32}
                        />
                        <p className="text-[rgb(var(--text-secondary))]">
                          {approvedOnly
                            ? "No approved submissions to show yet."
                            : "No submissions yet"}
                        </p>
                      </div>
                    ) : (
                      <>
                      {approvedOnly && (
                        <p className="text-sm text-[rgb(var(--text-secondary))] mb-3">
                          Showing approved submissions.
                        </p>
                      )}
                      {/* Type and status filters */}
                      <div className="flex flex-wrap items-center gap-3 mb-4">
                        <span className="text-[rgb(var(--text-muted))] text-sm flex items-center gap-2">
                          <FaFilter size={14} />
                          Filter:
                        </span>
                        <Select
                          value={typeFilter}
                          onValueChange={(value) => setTypeFilter(value as "all" | "correction" | "gameSubmission")}
                        >
                          <SelectTrigger
                            className="w-[180px]"
                            aria-label="Filter by type"
                          >
                            <SelectValue placeholder="All types" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All types</SelectItem>
                            <SelectItem value="correction">Corrections</SelectItem>
                            <SelectItem value="gameSubmission">Game submissions</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select
                          value={statusFilter}
                          onValueChange={setStatusFilter}
                        >
                          <SelectTrigger
                            className="w-[180px]"
                            aria-label="Filter by status"
                          >
                            <SelectValue placeholder="All statuses" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All statuses</SelectItem>
                            {availableStatuses.map((status) => (
                              <SelectItem key={status} value={status}>
                                {STATUS_LABELS[status] ?? status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {(typeFilter !== "all" || statusFilter !== "all") && (
                          <button
                            type="button"
                            onClick={() => {
                              setTypeFilter("all");
                              setStatusFilter("all");
                            }}
                            className="text-link hover:underline text-sm"
                          >
                            Clear filters
                          </button>
                        )}
                      </div>
                      {filteredSubmissions.length === 0 ? (
                        <div className="text-center py-8">
                          <p className="text-[rgb(var(--text-secondary))]">No submissions match the current filters.</p>
                          <button
                            type="button"
                            onClick={() => {
                              setTypeFilter("all");
                              setStatusFilter("all");
                            }}
                            className="mt-2 text-link hover:underline text-sm"
                          >
                            Clear filters
                          </button>
                        </div>
                      ) : (
                      <>
                      <div className="space-y-3">
                          {paginatedSubmissions.map((submission) => {
                            const correction =
                              submission.type === "correction"
                                ? (submission as Correction & {
                                    type: "correction";
                                  })
                                : null;
                            const reviewNotes =
                              submission.status === "rejected" ||
                              submission.status === "modified"
                                ? submission.reviewNotes
                                : undefined;
                            const showSupersededHint =
                              correction?.status === "superseded";
                            const gameSubmission =
                              submission.type === "gameSubmission"
                                ? (submission as GameSubmission)
                                : null;
                            const removedFields =
                              gameSubmission?.removedFields ?? [];

                            const edited =
                              correction?.status === "modified" &&
                              correction.finalValue !== undefined;
                            const applied =
                              correction?.status === "approved" ||
                              correction?.status === "modified";

                            return (
                          <div
                            key={`${submission.type}-${submission.id}`}
                            className="rounded-lg border border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] hover:border-[rgb(var(--color-primary))]/40 transition-colors"
                          >
                          <Link
                            href={`/games/${submission.gameSlug}`}
                            className="block p-3 sm:p-4 group"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <FaGamepad
                                    className="text-link flex-shrink-0"
                                    size={14}
                                  />
                                  <h3 className="text-[rgb(var(--text-primary))] font-semibold truncate group-hover:text-link transition-colors">
                                    {submission.gameTitle}
                                  </h3>
                                </div>
                                <p className="text-xs text-[rgb(var(--text-muted))] flex flex-wrap items-center gap-x-3 gap-y-1">
                                  <span>
                                    {submission.type === "correction"
                                      ? "Correction"
                                      : "Game submission"}
                                  </span>
                                  {correction ? (
                                    <>
                                      <span>
                                        {getFieldDisplayName(correction.field)}
                                      </span>
                                    </>
                                  ) : null}
                                  <span>
                                    {formatDateTime(submission.submittedAt)}
                                  </span>
                                </p>
                                {reviewNotes && (
                                  <p className="text-[rgb(var(--text-secondary))] text-xs mt-2 p-2 bg-[rgb(var(--bg-card))] rounded border border-[rgb(var(--border-color))]">
                                    <span className="font-medium text-[rgb(var(--text-primary))]">
                                      Reviewer notes:{" "}
                                    </span>
                                    {reviewNotes}
                                  </p>
                                )}
                                {showSupersededHint && (
                                  <p className="text-[rgb(var(--text-muted))] text-xs mt-2">
                                    Replaced by a newer correction
                                    {isOwnProfile ? " you submitted" : ""} for
                                    the same field.
                                  </p>
                                )}
                                {gameSubmission?.status === "superseded" && (
                                  <p className="text-[rgb(var(--text-muted))] text-xs mt-2">
                                    Another submission was approved first. This
                                    doesn&apos;t count against the approval rate.
                                  </p>
                                )}
                                {removedFields.length > 0 && (
                                  <p className="text-[rgb(var(--text-muted))] text-xs mt-2">
                                    Already updated by another approved submission:{" "}
                                    {removedFields.map(getFieldDisplayName).join(", ")}.
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <StatusPill
                                  status={submission.status}
                                  label={getCorrectionStatusLabel(
                                    submission.status
                                  )}
                                />
                                <FaChevronRight
                                  className="text-[rgb(var(--text-muted))] group-hover:text-link transition-colors"
                                  size={12}
                                />
                              </div>
                            </div>
                          </Link>
                          {correction && (
                            <details className="border-t border-[rgb(var(--border-color))] px-3 sm:px-4">
                              <summary className="cursor-pointer py-3 text-sm text-link">
                                What changed
                              </summary>
                              <div className="mb-3 rounded-lg bg-[rgb(var(--bg-card))] p-3">
                                <CorrectionValueDiff
                                  oldValue={correction.oldValue}
                                  newValue={
                                    edited
                                      ? correction.finalValue
                                      : correction.newValue
                                  }
                                  oldLabel="Before"
                                  newLabel={applied ? "After" : "Proposed"}
                                  showClearHint={false}
                                />
                                {edited && (
                                  <p className="mt-2 whitespace-pre-wrap break-all text-xs text-[rgb(var(--text-secondary))]">
                                    Originally submitted:{" "}
                                    {formatCorrectionValue(correction.newValue, true)}
                                  </p>
                                )}
                              </div>
                            </details>
                          )}
                          </div>
                            );
                          })}
                      </div>
                        {/* Pagination */}
                        {totalPages > 1 && (
                          <nav
                            className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6"
                            aria-label="Submissions pagination"
                          >
                            <div className="text-sm text-[rgb(var(--text-secondary))]">
                              Showing {startIndex + 1}-{Math.min(endIndex, filteredSubmissions.length)} of {filteredSubmissions.length} submissions
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                                disabled={currentPage === 1}
                                className="px-4 py-2 bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg border border-[rgb(var(--border-color))] hover:border-link transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                aria-label="Previous page"
                              >
                                Previous
                              </button>
                              <div className="flex items-center gap-1" role="group" aria-label="Page numbers">
                                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                  let pageNum: number;
                                  if (totalPages <= 5) {
                                    pageNum = i + 1;
                                  } else if (currentPage <= 3) {
                                    pageNum = i + 1;
                                  } else if (currentPage >= totalPages - 2) {
                                    pageNum = totalPages - 4 + i;
                                  } else {
                                    pageNum = currentPage - 2 + i;
                                  }
                                  return (
                                    <button
                                      key={pageNum}
                                      onClick={() => setCurrentPage(pageNum)}
                                      className={`px-3 py-2 rounded-lg border transition-colors ${
                                        currentPage === pageNum
                                          ? "bg-olive text-white border-link"
                                          : "bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] border-[rgb(var(--border-color))] hover:border-link"
                                      }`}
                                      aria-label={`Page ${pageNum}`}
                                      aria-current={currentPage === pageNum ? "page" : undefined}
                                    >
                                      {pageNum}
                                    </button>
                                  );
                                })}
                              </div>
                              <button
                                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                                disabled={currentPage === totalPages}
                                className="px-4 py-2 bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg border border-[rgb(var(--border-color))] hover:border-link transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                aria-label="Next page"
                              >
                                Next
                              </button>
                            </div>
                          </nav>
                        )}
                      </>
                    )}
                  </>
                )}
                </>
                )}
              </div>
            );
          })()}

        {/* Empty State for No Submissions */}
        {profileUser.submissionsCount === 0 && (
          <div className={`${sectionClass} py-10 text-center`}>
            <FaEdit
              className="mx-auto text-[rgb(var(--text-muted))] mb-4"
              size={48}
            />
            <h3 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-2">
              No Contributions Yet
            </h3>
            <p className="text-gray-400 mb-6">
              {isOwnProfile
                ? "Start contributing by submitting corrections to games!"
                : "This user hasn't made any contributions yet."}
            </p>
            {isOwnProfile && (
              <Link
                href="/supported-games"
                className="inline-flex items-center gap-2 px-6 py-3 bg-olive hover:bg-olive-hover text-white rounded-lg transition-colors font-medium"
              >
                <FaGamepad />
                Browse Games
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
