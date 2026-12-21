import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/api-auth";
import { validateCSRFToken } from "@/lib/csrf";
import { flagPiratedChange } from "@/lib/flag-pirated";
import { getGFWLDatabase } from "@/lib/mongodb";
import { triggerPusherEvent, PUSHER_EVENTS } from "@/lib/pusher-server";
import { revalidateGameDerivedPaths } from "@/lib/revalidate-game-derived-paths";
import {
  safeLog,
  sanitizeString,
  rateLimiters,
  getClientIdentifier,
} from "@/lib/security";

// POST - Undo an approved change that pointed to pirated content (admin only)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const { user } = auth;

    const identifier = getClientIdentifier(request, user.id);
    if (!rateLimiters.admin.isAllowed(identifier)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    if (!(await validateCSRFToken(request.headers.get("X-CSRF-Token")))) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const reason = sanitizeString(String(body.reason || ""), 1000);
    if (!reason) {
      return NextResponse.json({ error: "A reason is required" }, { status: 400 });
    }

    const { id } = await params;
    const result = await flagPiratedChange(await getGFWLDatabase(), {
      auditLogId: sanitizeString(id, 50),
      admin: { id: user.id, name: user.name },
      reason,
      removeAccess: body.removeAccess !== false,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    revalidatePath("/dashboard/audit");
    if (result.gameSlug === "faq") {
      revalidatePath("/faq");
      revalidatePath("/");
      triggerPusherEvent(PUSHER_EVENTS.FAQ_UPDATED);
    } else {
      revalidateGameDerivedPaths(result.gameSlug);
      triggerPusherEvent(PUSHER_EVENTS.GAME_UPDATED, { slug: result.gameSlug });
    }
    if (result.reviewer === "removed") {
      triggerPusherEvent(PUSHER_EVENTS.USERS_UPDATED, { userId: result.reviewerId });
    }

    return NextResponse.json({
      restored: result.restored,
      skipped: result.skipped,
      reviewer: result.reviewer,
    });
  } catch (error) {
    safeLog.error("Error flagging a change:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
