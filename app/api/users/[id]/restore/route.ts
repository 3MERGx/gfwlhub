import { NextRequest, NextResponse } from "next/server";
import { restoreDeletedUser } from "@/lib/crowdsource-service-mongodb";
import { safeLog, sanitizeString, rateLimiters, getClientIdentifier } from "@/lib/security";
import { requireAdmin } from "@/lib/api-auth";
import { revalidatePath } from "next/cache";
import { triggerPusherEvent, PUSHER_EVENTS } from "@/lib/pusher-server";
import { validateCSRFToken } from "@/lib/csrf";
import { getGFWLDatabase } from "@/lib/mongodb";
import { toObjectId } from "@/lib/mongo-sanitize";
import { ADMIN_ACCOUNT_ERROR, mayManageAccount } from "@/lib/developers";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const identifier = getClientIdentifier(request, session.user.id);
    if (!rateLimiters.admin.isAllowed(identifier)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const { id } = await params;
    const sanitizedId = sanitizeString(String(id || ""), 50);

    if (!sanitizedId || !/^[a-f\d]{24}$/i.test(sanitizedId)) {
      return NextResponse.json(
        { error: "Invalid user ID" },
        { status: 400 }
      );
    }

    // CSRF protection
    const body = await request.json().catch(() => ({}));
    const csrfToken = request.headers.get("X-CSRF-Token") || body._csrf;
    if (!(await validateCSRFToken(csrfToken))) {
      return NextResponse.json(
        { error: "Invalid CSRF token" },
        { status: 403 }
      );
    }
    
    // Remove CSRF token from body if present
    delete body._csrf;
    
    // Check for admin override (developer-only feature)
    const adminOverride = body.adminOverride === true;

    // Only developers can use admin override
    const devEmails =
      process.env.DEVELOPER_EMAILS?.split(",").map((e) => e.trim()) || [];
    const isDeveloper =
      session.user.email && devEmails.includes(session.user.email);

    if (adminOverride && !isDeveloper) {
      return NextResponse.json(
        { error: "Only developers can override grace period restrictions" },
        { status: 403 }
      );
    }

    const db = await getGFWLDatabase();
    const targetId = toObjectId(sanitizedId);
    const target = targetId
      ? await db.collection("users").findOne({ _id: targetId })
      : null;
    if (target && !mayManageAccount(session.user.email, target)) {
      return NextResponse.json({ error: ADMIN_ACCOUNT_ERROR }, { status: 403 });
    }

    // Restore the user
    const restored = await restoreDeletedUser(sanitizedId, adminOverride);

    if (!restored) {
      return NextResponse.json(
        {
          error: adminOverride
            ? "Cannot restore this user. They may not be deleted."
            : "Cannot restore this user. Grace period (30 days) has expired or they may be anonymized. Contact a developer for admin override.",
        },
        { status: 400 }
      );
    }

    // Noted on the account, like every other moderation action
    const restoredUser = await db.collection("users").findOne({ _id: targetId! });
    await db.collection("users").updateOne(
      { _id: targetId! },
      {
        $push: {
          moderationHistory: {
            $each: [
              {
                moderatedUser: {
                  id: sanitizedId,
                  name: restoredUser?.name || "Unknown User",
                },
                moderator: {
                  id: session.user.id,
                  name: session.user.name || "Unknown Admin",
                },
                timestamp: new Date(),
                action: "Account restored",
                reason: adminOverride
                  ? "Restored after the 30-day grace period"
                  : "No reason provided",
                previousStatus: "deleted",
                newStatus: restoredUser?.status || "active",
              },
            ],
            $position: 0,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      }
    );

    // Revalidate paths
    revalidatePath("/dashboard/users");
    revalidatePath(`/profile/${sanitizedId}`);
    revalidatePath("/");

    triggerPusherEvent(PUSHER_EVENTS.USERS_UPDATED, { userId: sanitizedId });

    return NextResponse.json({
      success: true,
      overrideUsed: adminOverride,
    });
  } catch (error) {
    safeLog.error("Error restoring user:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
