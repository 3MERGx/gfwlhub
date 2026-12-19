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

// POST - Publish/enable a game (admin only)
export async function POST(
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
    const csrfToken = request.headers.get("X-CSRF-Token");
    if (!(await validateCSRFToken(csrfToken))) {
      return NextResponse.json(
        { error: "Invalid CSRF token" },
        { status: 403 }
      );
    }

    const { slug } = await params;
    const sanitizedSlug = sanitizeString(String(slug || ""), 200);

    if (!sanitizedSlug) {
      return NextResponse.json(
        { error: "Invalid game slug" },
        { status: 400 }
      );
    }

    const db = await getGFWLDatabase();
    const gamesCollection = db.collection("Games");

    // Get the game
    const game = await gamesCollection.findOne({ slug: sanitizedSlug });

    if (!game) {
      return NextResponse.json(
        { error: "Game not found" },
        { status: 404 }
      );
    }

    // Check if game has minimum required fields
    const shown = (await getGameBySlug(sanitizedSlug)) ?? game;
    if (missingRequired(shown).length > 0) {
      return NextResponse.json(
        { error: "Game does not have the minimum required fields to be published" },
        { status: 400 }
      );
    }

    // Update game to set featureEnabled to true
    await gamesCollection.updateOne(
      { slug: sanitizedSlug },
      {
        $set: {
          featureEnabled: true,
          publishedAt: new Date(),
          publishedBy: session.user.id,
        },
      }
    );

    if (!game.featureEnabled) {
      await logAdminChange(auth.user, {
        field: "gamePublished",
        title: game.title,
        slug: sanitizedSlug,
        oldValue: "Not published",
        newValue: "Published",
      });
    }

    // Revalidate paths
    revalidatePath("/dashboard/games");
    revalidateGameDerivedPaths(sanitizedSlug);

    triggerPusherEvent(PUSHER_EVENTS.GAME_UPDATED, { slug: sanitizedSlug });
    triggerPusherEvent(PUSHER_EVENTS.GAMES_UPDATED);

    return NextResponse.json({ success: true });
  } catch (error) {
    safeLog.error("Error publishing game:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

