"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import UserAvatar from "@/components/UserAvatar";
import { safeLog } from "@/lib/security";
import { useDebounce } from "@/hooks/useDebounce";
import { compareContributors } from "@/lib/leaderboard";
import type { LeaderboardUser, SortField, SortOrder } from "@/types/leaderboard";
import {
  FaTrophy,
  FaMedal,
  FaSearch,
  FaSortAmountDown,
  FaSortAmountUp,
  FaUsers,
  FaUserShield,
  FaUserCheck,
  FaTimes,
  FaRedo,
} from "react-icons/fa";
import { useListMotion } from "@/hooks/useListMotion";
import CountUp from "@/components/motion/CountUp";

/** Direction a column starts in when first chosen. */
const defaultOrder = (field: SortField): SortOrder =>
  field === "rank" || field === "name" ? "asc" : "desc";

export default function LeaderboardPage() {
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<LeaderboardUser[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("approved");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const tableRef = useListMotion(currentPage);
  const cardsRef = useListMotion(currentPage);
  const ITEMS_PER_PAGE = 50;

  // Pagination
  const totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

  const clearFilters = () => {
    setSearchQuery("");
    setRoleFilter("all");
    setSortField("approved");
    setSortOrder("desc");
  };

  const debouncedSearchQuery = useDebounce(searchQuery, 400);
  const isFiltered =
    roleFilter !== "all" || !!debouncedSearchQuery.trim();

  const fetchLeaderboard = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/leaderboard");
      if (response.ok) {
        const data = await response.json();

        const rankedData = [...(data as LeaderboardUser[])]
          .sort(compareContributors)
          .map((user, index) => ({ ...user, rank: index + 1 }));

        setUsers(rankedData);
        setFilteredUsers(rankedData);
      } else {
        setError("Failed to load leaderboard. Please try again.");
      }
    } catch (err) {
      safeLog.error("Error fetching leaderboard:", err);
      setError("Failed to load leaderboard. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  // Recalculate ranks when role filter changes, then apply search and sort
  useEffect(() => {
    let filtered = [...users];

    // Apply role filter first
    if (roleFilter !== "all") {
      filtered = filtered.filter((user) => user.role === roleFilter);
      
      // Recalculate ranks for the filtered group
      filtered = filtered
        .sort(compareContributors)
        .map((user, index) => ({ ...user, rank: index + 1 }));
    }
    // If role filter is "all", use original ranks from users array

    // Apply search filter (ranks stay the same) - using debounced value
    if (debouncedSearchQuery) {
      filtered = filtered.filter((user) =>
        user.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase())
      );
    }

    // Apply sorting (but keep rank from role filter)
    filtered.sort((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case "rank":
          comparison = a.rank - b.rank;
          break;
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "submissions":
          comparison = a.submissionsCount - b.submissionsCount;
          break;
        case "approved":
          comparison = a.approvedCount - b.approvedCount;
          break;
        case "approvalRate":
          comparison = a.approvalRate - b.approvalRate;
          break;
      }

      // Ties always list the better rank first.
      return (sortOrder === "asc" ? comparison : -comparison) || a.rank - b.rank;
    });

    setFilteredUsers(filtered);
    setCurrentPage(1);
  }, [users, roleFilter, debouncedSearchQuery, sortField, sortOrder]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder(defaultOrder(field));
    }
  };

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <FaTrophy className="text-yellow-400" size={20} />;
    if (rank === 2) return <FaMedal className="text-gray-400" size={20} />;
    if (rank === 3) return <FaMedal className="text-orange-400" size={20} />;
    return null;
  };

  const getRankBadgeClass = (rank: number) => {
    if (rank === 1) return "bg-yellow-400/20 text-yellow-400 border-yellow-400/40";
    if (rank === 2) return "bg-gray-400/20 text-gray-400 border-gray-400/40";
    if (rank === 3) return "bg-orange-400/20 text-orange-400 border-orange-400/40";
    return "bg-gray-700/20 text-gray-400 border-gray-700/40";
  };

  const getRoleTag = (role: string) => {
    if (role !== "admin" && role !== "reviewer") return null;
    const Icon = role === "admin" ? FaUserShield : FaUserCheck;
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[rgb(var(--border-color))] px-1.5 py-0.5 text-xs font-medium text-[rgb(var(--text-secondary))]">
        <Icon
          size={11}
          className={role === "admin" ? "text-red-500" : "text-blue-500"}
          aria-hidden
        />
        {role === "admin" ? "Admin" : "Reviewer"}
      </span>
    );
  };

  const SortableHeader = ({
    field,
    label,
    className = "",
  }: {
    field: SortField;
    label: string;
    className?: string;
  }) => {
    const isActive = sortField === field;
    const ariaSort =
      !isActive ? "none" : sortOrder === "asc" ? "ascending" : "descending";
    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        aria-sort={ariaSort}
        className={`flex items-center gap-2 hover:text-[rgb(var(--text-primary))] transition-colors ${className} ${
          isActive ? "text-[rgb(var(--text-primary))]" : "text-[rgb(var(--text-secondary))]"
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          sortOrder === "desc" ? (
            <FaSortAmountDown size={12} />
          ) : (
            <FaSortAmountUp size={12} />
          )
        ) : (
          <FaSortAmountDown size={12} className="opacity-30" />
        )}
      </button>
    );
  };

  if (error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
          <p className="text-[rgb(var(--text-primary))] mb-4">{error}</p>
          <button
            type="button"
            onClick={() => fetchLeaderboard()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-olive text-white rounded-lg hover:opacity-90 transition-opacity"
            aria-label="Retry loading leaderboard"
          >
            <FaRedo size={16} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-link mx-auto mb-4"></div>
            <p className="text-[rgb(var(--text-secondary))]">Loading leaderboard...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
      <div className="max-w-7xl mx-auto">
          <DashboardPageHeader
            title="Community Leaderboard"
            subtitle="Top contributors ranked by approved submissions"
            icon={<FaTrophy className="text-yellow-400" size={24} />}
          />

          {/* Search and Filters: one row from small screens up */}
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 mb-3">
            <div className="relative flex-1 min-w-0">
              <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[rgb(var(--text-muted))]" aria-hidden />
              <input
                type="text"
                placeholder="Search by name..."
                aria-label="Search contributors by name"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-11 pl-10 pr-11 bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-primary))] rounded-lg border border-[rgb(var(--border-color))] focus:border-link focus:outline-none text-sm sm:text-base"
              />
              {(searchQuery || roleFilter !== "all") && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="absolute right-1 top-1/2 transform -translate-y-1/2 text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] transition-colors p-3 touch-manipulation"
                  title="Clear filters"
                  aria-label="Clear filters"
                >
                  <FaTimes size={16} />
                </button>
              )}
            </div>

            <div className="flex gap-2 sm:gap-3">
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger aria-label="Filter by role" className="flex-1 min-w-0 sm:w-40 data-[size=default]:h-11">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="user">Users</SelectItem>
                  <SelectItem value="reviewer">Reviewers</SelectItem>
                  <SelectItem value="admin">Admins</SelectItem>
                </SelectContent>
              </Select>

              {/* The desktop table sorts from its headers instead */}
              <Select
                value={sortField === "rank" ? "approved" : sortField}
                onValueChange={(value) => {
                  setSortField(value as SortField);
                  setSortOrder(defaultOrder(value as SortField));
                }}
              >
                <SelectTrigger aria-label="Sort by" className="flex-1 min-w-0 sm:w-48 lg:hidden data-[size=default]:h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="approved">Most approved</SelectItem>
                  <SelectItem value="approvalRate">Approval rate</SelectItem>
                  <SelectItem value="submissions">Most submissions</SelectItem>
                  <SelectItem value="name">Name (A to Z)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Totals for the current filter */}
          <p className="text-sm text-[rgb(var(--text-secondary))] mb-3">
            <span className="font-semibold text-[rgb(var(--text-primary))]"><CountUp value={filteredUsers.length} /></span>
            {isFiltered ? ` of ${users.length}` : ""} contributors
            {" · "}
            <span className="font-semibold text-[rgb(var(--text-primary))]"><CountUp value={filteredUsers.reduce((sum, user) => sum + user.submissionsCount, 0)} /></span> submissions
            {" · "}
            <span className="font-semibold text-[rgb(var(--text-primary))]"><CountUp value={filteredUsers.reduce((sum, user) => sum + user.approvedCount, 0)} /></span> approved
            {filteredUsers.some((user) => user.supersededCount > 0) && (
              <>
                {" · "}
                <span className="font-semibold text-[rgb(var(--text-primary))]"><CountUp value={filteredUsers.reduce((sum, user) => sum + (user.supersededCount || 0), 0)} /></span> superseded
              </>
            )}
          </p>

          {/* Desktop Table (hidden on mobile) */}
          <div className="hidden lg:block bg-[rgb(var(--bg-card))] rounded-xl border border-[rgb(var(--border-color))] overflow-hidden shadow-2xl">
            {/* Table Header */}
            <div className="grid grid-cols-10 gap-4 px-6 py-4 border-b border-[rgb(var(--border-color))] bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-secondary))] text-xs font-semibold uppercase tracking-wider">
              <div className="col-span-1 flex items-center justify-center">
                <SortableHeader field="rank" label="Rank" className="justify-center" />
              </div>
              <div className="col-span-3 flex items-center">
                <SortableHeader field="name" label="User" />
              </div>
              <div className="col-span-2 flex items-center justify-center">
                <SortableHeader field="submissions" label="Submissions" className="justify-center" />
              </div>
              <div className="col-span-2 flex items-center justify-center">
                <SortableHeader field="approved" label="Approved" className="justify-center" />
              </div>
              <div className="col-span-2 flex items-center justify-center">
                <SortableHeader field="approvalRate" label="Approval Rate" className="justify-center" />
              </div>
            </div>

            {/* Table Rows */}
            <div ref={tableRef} className="divide-y divide-[rgb(var(--border-color))]">
              {paginatedUsers.length === 0 ? (
                <div className="p-12 text-center text-[rgb(var(--text-secondary))]">
                  <FaUsers size={48} className="mx-auto mb-4 text-[rgb(var(--text-muted))]" />
                  <p className="text-lg">No contributors found</p>
                  <p className="text-sm text-[rgb(var(--text-muted))] mt-1">Try adjusting your filters</p>
                </div>
              ) : (
                paginatedUsers.map((user) => {
                  return (
                    <div
                      key={user.id}
                      data-flip={user.id}
                      className="grid grid-cols-10 gap-4 px-6 py-4 hover:bg-[rgb(var(--bg-card-alt))] transition-all duration-200 group"
                    >
                      {/* Rank */}
                      <div className="col-span-1 flex items-center justify-center">
                        <div className={`flex items-center justify-center gap-2 px-3 py-1.5 rounded-md border font-bold ${getRankBadgeClass(user.rank)}`}>
                          {getRankIcon(user.rank)}
                          <span>#{user.rank}</span>
                        </div>
                      </div>

                      {/* User Info */}
                      <div className="col-span-3 flex items-center gap-3 min-w-0">
                        <UserAvatar
                          name={user.name}
                          src={user.avatar}
                          size={40}
                          className="ring-2 ring-[rgb(var(--border-color))] group-hover:ring-link/30 transition-all"
                        />
                        <div className="flex-1 min-w-0 flex items-center gap-2">
                          <Link
                            href={`/profile/${user.id}`}
                            className="text-[rgb(var(--text-primary))] font-semibold text-sm hover:text-link transition-colors truncate"
                          >
                            {user.name}
                          </Link>
                          {getRoleTag(user.role)}
                        </div>
                      </div>

                      {/* Submissions */}
                      <div className="col-span-2 flex flex-col items-center justify-center">
                        <span className="text-base font-bold text-[rgb(var(--text-primary))] bg-olive/10 px-4 py-1.5 rounded-md">
                          {user.submissionsCount}
                        </span>
                        {user.supersededCount > 0 && (
                          <span className="mt-1 text-xs text-[rgb(var(--text-secondary))]">
                            {user.supersededCount} superseded
                          </span>
                        )}
                      </div>

                      {/* Approved */}
                      <div className="col-span-2 flex items-center justify-center">
                        <span className="text-base font-bold text-link">
                          {user.approvedCount}
                        </span>
                      </div>

                      {/* Approval Rate */}
                      <div className="col-span-2 flex items-center justify-center">
                        <div className="flex flex-col items-center">
                          {user.reviewedCount === 0 ? (
                            <>
                              <div className="text-lg font-bold text-[rgb(var(--text-muted))] mb-1" title="No submissions reviewed yet">
                                Pending
                              </div>
                              <div className="w-24 bg-[rgb(var(--bg-card-alt))] rounded-full h-2 overflow-hidden" aria-hidden="true">
                                <div className="h-full w-0 bg-transparent" />
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="text-lg font-bold text-[rgb(var(--text-primary))] mb-1">
                                {user.approvalRate.toFixed(1)}%
                              </div>
                              <div className="w-24 bg-[rgb(var(--bg-card-alt))] rounded-full h-2 overflow-hidden">
                                <div
                                  className={`animate-fill h-full transition-all ${
                                    user.approvalRate >= 75
                                      ? "bg-link"
                                      : user.approvalRate >= 50
                                      ? "bg-yellow-500"
                                      : "bg-red-500"
                                  }`}
                                  style={{ width: `${user.approvalRate}%` }}
                                />
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Compact list (below the desktop breakpoint) */}
          <div ref={cardsRef} className="lg:hidden divide-y divide-[rgb(var(--border-color))] bg-[rgb(var(--bg-card))] rounded-lg border border-[rgb(var(--border-color))] overflow-hidden">
            {paginatedUsers.length === 0 ? (
              <div className="p-8 text-center text-[rgb(var(--text-secondary))]">
                <FaUsers size={48} className="mx-auto mb-4 text-[rgb(var(--text-muted))]" />
                <p className="text-base">No contributors found</p>
                <p className="text-sm text-[rgb(var(--text-muted))] mt-1">Try adjusting your filters</p>
              </div>
            ) : (
              <>
                <div className="flex justify-between bg-[rgb(var(--bg-card-alt))] px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[rgb(var(--text-secondary))]" aria-hidden>
                  <span>Contributor</span>
                  <span>Approved</span>
                </div>
                {paginatedUsers.map((user) => (
                  <div
                    key={user.id}
                    data-flip={user.id}
                    className="flex items-center gap-2.5 px-3 py-2.5"
                  >
                    <span className={`flex w-8 shrink-0 justify-center rounded-md border py-0.5 text-xs font-bold ${getRankBadgeClass(user.rank)}`}>
                      {user.rank}
                    </span>
                    <UserAvatar name={user.name} src={user.avatar} size={36} />
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/profile/${user.id}`}
                        className="block truncate text-[rgb(var(--text-primary))] font-semibold text-sm hover:text-link transition-colors"
                      >
                        {user.name}
                      </Link>
                      <p className="text-xs text-[rgb(var(--text-secondary))]">
                        {(user.role === "admin" || user.role === "reviewer") && (
                          <>
                            <span className={`font-medium ${user.role === "admin" ? "text-red-600 dark:text-red-400" : "text-blue-600 dark:text-blue-400"}`}>
                              {user.role === "admin" ? "Admin" : "Reviewer"}
                            </span>
                            {" · "}
                          </>
                        )}
                        {user.submissionsCount} submitted
                        {user.supersededCount > 0 && ` · ${user.supersededCount} superseded`}
                        {" · "}
                        {user.reviewedCount === 0
                          ? "unreviewed"
                          : `${Number(user.approvalRate.toFixed(1))}%`}
                      </p>
                    </div>
                    <p className="shrink-0 text-lg font-bold text-[rgb(var(--text-primary))] tabular-nums">
                      {user.approvedCount}
                      <span className="sr-only"> approved</span>
                    </p>
                  </div>
                ))}
              </>
            )}
          </div>

          {/* Pagination - show whenever there is more than one page */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">
              <div className="text-sm text-[rgb(var(--text-secondary))]">
                Page {currentPage} of {totalPages}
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
                <div className="flex items-center gap-1">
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
            </div>
          )}
        </div>
      </div>
  );
}

