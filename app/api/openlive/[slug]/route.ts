import { NextRequest, NextResponse } from "next/server";
import { requireOpenLive } from "@/lib/api-auth";
import { validateCSRFToken } from "@/lib/csrf";
import { getGameBySlug } from "@/lib/games-service";
import { saveOpenLiveEntry } from "@/lib/openlive";
import { parseOpenLiveInput } from "@/lib/openlive-shared";
import { triggerPusherEvent, PUSHER_EVENTS } from "@/lib/pusher-server";
import { revalidateGameDerivedPaths } from "@/lib/revalidate-game-derived-paths";
import { getClientIdentifier, rateLimiters, safeLog } from "@/lib/security";

/** Set one game's OpenLIVE status. This is the only thing the developer role can change. */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const auth = await requireOpenLive();
    if (!auth.ok) return auth.response;

    const identifier = getClientIdentifier(request, auth.session.user.id);
    if (!rateLimiters.admin.isAllowed(identifier)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    if (!(await validateCSRFToken(request.headers.get("X-CSRF-Token")))) {
      return NextResponse.json(
        { error: "Invalid CSRF token" },
        { status: 403 }
      );
    }

    const parsed = parseOpenLiveInput(await request.json().catch(() => null));
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { slug } = await params;
    const game = await getGameBySlug(slug);
    if (!game) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    const entry = await saveOpenLiveEntry(
      game.slug,
      parsed.value,
      auth.session.user.id
    );

    revalidateGameDerivedPaths(game.slug);
    triggerPusherEvent(PUSHER_EVENTS.GAME_UPDATED, { slug: game.slug });

    return NextResponse.json({ entry });
  } catch (error) {
    safeLog.error("Error saving OpenLIVE status:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
