import { NextRequest, NextResponse } from "next/server";
import { getGFWLDatabase } from "@/lib/mongodb";
import { safeLog, sanitizeString, rateLimiters, getClientIdentifier } from "@/lib/security";
import { requireAdmin } from "@/lib/api-auth";
import { revalidatePath } from "next/cache";
import { revalidateGameDerivedPaths } from "@/lib/revalidate-game-derived-paths";
import { validateCSRFToken } from "@/lib/csrf";
import { triggerPusherEvent, PUSHER_EVENTS } from "@/lib/pusher-server";
import { logAdminChange } from "@/lib/admin-audit";
import { cleanGameInput, crossFieldError } from "@/lib/admin-game-input";
import { missingRequired } from "@/lib/game-completeness";

// POST - Add a new game to the database (admin only)
export async function POST(request: NextRequest) {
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

    // Same checks as editing a game. Anything left empty is not stored.
    const cleaned = cleanGameInput(body);
    if (!cleaned.ok) {
      return NextResponse.json({ error: cleaned.error }, { status: 400 });
    }
    const fields = Object.fromEntries(
      Object.entries(cleaned.fields).filter(([, value]) =>
        Array.isArray(value) ? value.length > 0 : value !== ""
      )
    );

    const sanitizedTitle = (fields.title as string) || "";
    const sanitizedSlug = sanitizeString(String(body.slug || ""), 200);

    if (!sanitizedTitle || !sanitizedSlug || !fields.activationType || !fields.status) {
      return NextResponse.json(
        { error: "Missing required fields: title, slug, activationType, status" },
        { status: 400 }
      );
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(sanitizedSlug)) {
      return NextResponse.json(
        { error: "The page address can use lowercase letters, numbers and single hyphens" },
        { status: 400 }
      );
    }

    const crossError = crossFieldError(fields, Object.keys(fields));
    if (crossError) {
      return NextResponse.json({ error: crossError }, { status: 400 });
    }

    const db = await getGFWLDatabase();
    const gamesCollection = db.collection("Games");

    // Check if game with this slug already exists
    const existingGame = await gamesCollection.findOne({ slug: sanitizedSlug });
    if (existingGame) {
      return NextResponse.json(
        { error: "A game with this page address already exists" },
        { status: 409 }
      );
    }

    // New games start hidden
    const game: Record<string, unknown> = {
      ...fields,
      slug: sanitizedSlug,
      featureEnabled: false,
      readyToPublish: missingRequired(fields).length === 0,
    };

    // Insert the game
    const result = await gamesCollection.insertOne(game);
    await logAdminChange(auth.user, {
      field: "gameAdded",
      title: sanitizedTitle,
      slug: sanitizedSlug,
      oldValue: null,
      newValue: "Added",
    });

    // Revalidate paths
    revalidatePath("/dashboard/games");
    revalidateGameDerivedPaths(sanitizedSlug);

    triggerPusherEvent(PUSHER_EVENTS.GAME_UPDATED, { slug: sanitizedSlug });
    triggerPusherEvent(PUSHER_EVENTS.GAMES_UPDATED);

    return NextResponse.json({
      success: true,
      gameId: result.insertedId.toString(),
      slug: sanitizedSlug,
    });
  } catch (error) {
    safeLog.error("Error adding game:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

