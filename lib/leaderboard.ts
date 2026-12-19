import type { LeaderboardUser } from "@/types/leaderboard";

type Ranked = Pick<LeaderboardUser, "approvedCount" | "approvalRate" | "name">;

/** Ranking order: most approved first, then approval rate, then name. */
export function compareContributors(a: Ranked, b: Ranked): number {
  return (
    b.approvedCount - a.approvedCount ||
    b.approvalRate - a.approvalRate ||
    a.name.localeCompare(b.name)
  );
}
