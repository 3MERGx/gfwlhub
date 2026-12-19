/**
 * Leaderboard-specific types (contributors ranked by approved submissions).
 */

export interface LeaderboardUser {
  id: string;
  name: string;
  avatar: string | null;
  role: "user" | "openlive" | "reviewer" | "admin";
  submissionsCount: number;
  approvedCount: number;
  rejectedCount: number;
  reviewedCount: number;
  approvalRate: number;
  supersededCount: number;
  rank: number;
}

export type SortField =
  | "rank"
  | "name"
  | "submissions"
  | "approved"
  | "approvalRate";

export type SortOrder = "asc" | "desc";
