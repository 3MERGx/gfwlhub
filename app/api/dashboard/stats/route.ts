import { NextResponse } from "next/server";
import { getGFWLDatabase } from "@/lib/mongodb";
import { safeLog, rateLimiters, getClientIdentifier } from "@/lib/security";
import { requireReviewer } from "@/lib/api-auth";
import { effectiveStatus } from "@/lib/account-status";

export async function GET(request: Request) {
  try {
    const auth = await requireReviewer();
    if (!auth.ok) return auth.response;

    const identifier = getClientIdentifier(request, auth.user.id);
    if (!rateLimiters.admin.isAllowed(identifier)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const db = await getGFWLDatabase();

    // Fetch users
    const users = await db.collection("users").find({}).toArray();
    
    // Fetch corrections (submissions)
    const corrections = await db.collection("corrections").find({}).toArray();
    
    const [totalChanges, pendingGameSubmissions, pendingFaqSubmissions] =
      await Promise.all([
        db.collection("auditLogs").countDocuments(),
        db.collection("gameSubmissions").countDocuments({ status: "pending" }),
        db.collection("faqSubmissions").countDocuments({ status: "pending" }),
      ]);

    // Calculate stats
    const stats = {
      totalUsers: users.length,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      activeUsers: users.filter((u: any) => effectiveStatus(u) === "active").length,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      suspendedUsers: users.filter((u: any) => effectiveStatus(u) === "suspended").length,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      blockedUsers: users.filter((u: any) => effectiveStatus(u) === "blocked").length,
      totalSubmissions: corrections.length,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      pendingSubmissions: corrections.filter((c: any) => (c.status || "pending") === "pending").length,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      approvedSubmissions: corrections.filter((c: any) => (c.status || "pending") === "approved").length,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rejectedSubmissions: corrections.filter((c: any) => (c.status || "pending") === "rejected").length,
      pendingGameSubmissions,
      pendingFaqSubmissions,
      totalChanges: totalChanges,
    };

    return NextResponse.json(
      stats,
      {
        headers: {
          "Cache-Control": "private, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    safeLog.error("Error fetching dashboard stats:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

