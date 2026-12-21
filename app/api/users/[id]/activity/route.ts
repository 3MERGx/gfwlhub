import { NextRequest, NextResponse } from "next/server";
import { getGFWLDatabase } from "@/lib/mongodb";
import {
  canManageUsers,
  canReviewCorrections,
} from "@/lib/crowdsource-service-mongodb";
import { toObjectId } from "@/lib/mongo-sanitize";
import {
  safeLog,
  sanitizeString,
  rateLimiters,
  getClientIdentifier,
} from "@/lib/security";
import { requireSession } from "@/lib/api-auth";

const APPROVED = ["approved", "modified"];

/**
 * GET - The submissions listed on a profile.
 *
 * The owner and admins see everything. With "Show Recent Activity" on,
 * reviewers see everything too and other members see approved submissions.
 * With it off, neither sees the list. The pending count is a total, so it is
 * returned either way.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;
    const { user: viewer } = auth;

    const identifier = getClientIdentifier(request, viewer.id);
    if (!rateLimiters.api.isAllowed(identifier)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const { id } = await params;
    const userId = sanitizeString(String(id || ""), 50);
    const objectId = toObjectId(userId);
    if (!objectId) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    const db = await getGFWLDatabase();
    const user = await db.collection("users").findOne({ _id: objectId });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const isOwner = viewer.id === userId;
    const isAdmin = canManageUsers(viewer);
    if (!isOwner && !isAdmin && user.settings?.publicProfile === false) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const shared = user.settings?.showStatistics !== false;
    const full =
      isOwner || isAdmin || (shared && canReviewCorrections(viewer));

    const [corrections, gameSubmissions] = await Promise.all([
      db
        .collection("corrections")
        .find({ submittedBy: userId })
        .sort({ submittedAt: -1 })
        .toArray(),
      db
        .collection("gameSubmissions")
        .find({ submittedBy: userId })
        .sort({ submittedAt: -1 })
        .toArray(),
    ]);

    const pendingCount = [...corrections, ...gameSubmissions].filter(
      (s) => s.status === "pending"
    ).length;

    const visible = (status: string) =>
      full || (shared && APPROVED.includes(status));

    // Only what the profile shows. Reviewer notes are feedback for the
    // submitter, so members browsing someone else's profile don't get them.
    return NextResponse.json(
      {
        hidden: !full && !shared,
        approvedOnly: !full && shared,
        pendingCount,
        corrections: corrections
          // Flagged as pirated: the values stay with admins
          .filter((c) => visible(c.status) && (!c.flagged || isAdmin))
          .map((c) => ({
            id: c._id.toString(),
            gameSlug: c.gameSlug,
            gameTitle: c.gameTitle,
            field: c.field,
            status: c.status,
            oldValue: c.oldValue,
            // Members get what was applied, not what a reviewer edited out
            newValue:
              !full && c.status === "modified" && c.finalValue !== undefined
                ? c.finalValue
                : c.newValue,
            finalValue:
              full && c.status === "modified" ? c.finalValue : undefined,
            submittedAt: c.submittedAt,
            reviewNotes: full ? c.reviewNotes : undefined,
          })),
        gameSubmissions: gameSubmissions
          .filter((s) => visible(s.status))
          .map((s) => ({
            id: s._id.toString(),
            gameSlug: s.gameSlug,
            gameTitle: s.gameTitle,
            status: s.status,
            submittedAt: s.submittedAt,
            reviewNotes: full ? s.reviewNotes : undefined,
            // Details another approved submission had already covered
            removedFields: ((s.supersededFields ?? []) as string[]).filter(
              (field) => !(field in (s.proposedData ?? {}))
            ),
          })),
      },
      { headers: { "Cache-Control": "private, no-cache, must-revalidate" } }
    );
  } catch (error) {
    safeLog.error("Error fetching profile activity:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
