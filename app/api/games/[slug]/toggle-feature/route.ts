import { NextRequest, NextResponse } from "next/server";
import { getGFWLDatabase } from "@/lib/mongodb";
import { safeLog, sanitizeString, rateLimiters, getClientIdentifier } from "@/lib/security";
import { requireAdmin } from "@/lib/api-auth";
import { revalidatePath } from "next/cache";
import { revalidateGameDerivedPaths } from "@/lib/revalidate-game-derived-paths";
import { validateCSRFToken } from "@/lib/csrf";
import { triggerPusherEvent, PUSHER_EVENTS } from "@/lib/pusher-server";
import { logAdminChange } from "@/lib/admin-audit";
import { getGameBySlug } from "@/lib/games-service";
import { missingRequired } from "@/lib/game-completeness";

// PATCH - Toggle featureEnabled for a game (admin only)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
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

    // CSRF protection
    const body = await request.json();
    const csrfToken = request.headers.get("X-CSRF-Token") || body._csrf;
    if (!(await validateCSRFToken(csrfToken))) {
      return NextResponse.json(
        { error: "Invalid CSRF token" },
        { status: 403 }
      );
    }
    
    // Remove CSRF token from body if present
    delete body._csrf;

    const { slug } = await params;
    const { featureEnabled } = body;

    // Sanitize inputs
    const sanitizedSlug = sanitizeString(String(slug || ""), 200);

    if (!sanitizedSlug) {
      return NextResponse.json(
        { error: "Invalid game slug" },
        { status: 400 }
      );
    }

    // Validate featureEnabled
    if (typeof featureEnabled !== "boolean") {
      return NextResponse.json(
        { error: "featureEnabled must be a boolean" },
        { status: 400 }
      );
    }

    const db = await getGFWLDatabase();
    const gamesCollection = db.collection("Games"); // Use capital G to match games-service

    // Generate update ID (timestamp-based)
    const updateId = `${Date.now()}-${slug}`;
    
    // Create update history entry (for feature toggles, admin is both submitter and reviewer)
    const updateHistoryEntry = {
      updateId,
      timestamp: new Date(),
      submitter: {
        id: session.user.id,
        name: session.user.name || "Unknown",
      },
      reviewer: {
        id: session.user.id,
        name: session.user.name || "Unknown",
      },
      field: "featureEnabled",
      updateType: "featureToggle" as const,
      notes: `Feature ${featureEnabled ? "enabled" : "disabled"} by admin`,
    };

    const game = await gamesCollection.findOne({ slug: sanitizedSlug });
    if (!game) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    // Hiding is always allowed. Going public needs the basic details, judged on
    // what the public page would show.
    if (featureEnabled) {
      const missing = missingRequired((await getGameBySlug(sanitizedSlug)) ?? game);
      if (missing.length > 0) {
        return NextResponse.json(
          { error: `Add the ${missing.join(", ")} before making this game public.` },
          { status: 400 }
        );
      }
    }

    // Update existing game document with featureEnabled flag and update history
    await gamesCollection.updateOne(
      { slug: sanitizedSlug },
      {
        $set: {
          featureEnabled,
          updatedAt: new Date(),
          updatedBy: session.user.id,
          updatedByName: session.user.name || "Unknown",
        },
        $push: {
          updateHistory: updateHistoryEntry,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      }
    );

    if (Boolean(game.featureEnabled) !== featureEnabled) {
      await logAdminChange(auth.user, {
        field: "gameVisibility",
        title: game.title || sanitizedSlug,
        slug: sanitizedSlug,
        oldValue: game.featureEnabled ? "Enabled" : "Disabled",
        newValue: featureEnabled ? "Enabled" : "Disabled",
      });
    }

    // Revalidate paths
    revalidatePath("/dashboard/games");
    revalidateGameDerivedPaths(sanitizedSlug);

    triggerPusherEvent(PUSHER_EVENTS.GAME_UPDATED, { slug: sanitizedSlug });
    triggerPusherEvent(PUSHER_EVENTS.GAMES_UPDATED);

    return NextResponse.json({ success: true, featureEnabled });
  } catch (error) {
    safeLog.error("Error toggling game feature:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

