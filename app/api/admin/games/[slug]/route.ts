import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getGFWLDatabase } from "@/lib/mongodb";
import {
  safeLog,
  sanitizeString,
  rateLimiters,
  getClientIdentifier,
} from "@/lib/security";
import { requireAdmin } from "@/lib/api-auth";
import { validateCSRFToken } from "@/lib/csrf";
import { revalidateGameDerivedPaths } from "@/lib/revalidate-game-derived-paths";
import { triggerPusherEvent, PUSHER_EVENTS } from "@/lib/pusher-server";
import { logAdminChange } from "@/lib/admin-audit";
import { getGameBySlug } from "@/lib/games-service";
import { cleanGameInput, crossFieldError } from "@/lib/admin-game-input";
import { missingRequired } from "@/lib/game-completeness";
import { isCorrectionField } from "@/lib/mongo-sanitize";

type Params = { params: Promise<{ slug: string }> };

const tooMany = () =>
  NextResponse.json(
    { error: "Too many requests. Please try again later." },
    { status: 429 }
  );

const logValue = (value: unknown) => {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value as string[];
  return (value as string) || null;
};

// GET - Everything about one game, for the edit form (admin only)
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    if (!rateLimiters.admin.isAllowed(getClientIdentifier(request, auth.user.id))) {
      return tooMany();
    }

    const { slug } = await params;
    const game = await getGameBySlug(sanitizeString(String(slug || ""), 200));
    if (!game) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }
    return NextResponse.json(game, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    safeLog.error("Error fetching game for editing:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PATCH - Change a game's details directly, without a review (admin only)
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const { user } = auth;
    if (!rateLimiters.admin.isAllowed(getClientIdentifier(request, user.id))) {
      return tooMany();
    }
    if (!(await validateCSRFToken(request.headers.get("X-CSRF-Token")))) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await request.json();
    const cleaned = cleanGameInput(body?.changes);
    if (!cleaned.ok) {
      return NextResponse.json({ error: cleaned.error }, { status: 400 });
    }

    const { slug } = await params;
    const sanitizedSlug = sanitizeString(String(slug || ""), 200);
    const current = (await getGameBySlug(sanitizedSlug)) as unknown as Record<
      string,
      unknown
    > | null;
    if (!current) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    const changes = Object.fromEntries(
      Object.entries(cleaned.fields).filter(([field, value]) => {
        const before =
          current[field] ??
          (Array.isArray(value) ? [] : typeof value === "boolean" ? false : "");
        return JSON.stringify(before) !== JSON.stringify(value);
      })
    );
    const changed = Object.keys(changes);
    if (changed.length === 0) {
      return NextResponse.json({ success: true, changed });
    }

    const merged = { ...current, ...changes };
    if ("title" in changes && !changes.title) {
      return NextResponse.json({ error: "A game needs a title" }, { status: 400 });
    }
    const missing = missingRequired(merged);
    // Only what this edit empties. A public game that already lacks something
    // can still have its other details fixed.
    const alreadyMissing = missingRequired(current);
    const removed = missing.filter((label) => !alreadyMissing.includes(label));
    if (current.featureEnabled && removed.length > 0) {
      return NextResponse.json(
        {
          error: `This game is public, so it needs the ${removed.join(", ")}. Hide it first, or fill that in.`,
        },
        { status: 400 }
      );
    }
    const crossError = crossFieldError(merged, changed);
    if (crossError) {
      return NextResponse.json({ error: crossError }, { status: 400 });
    }

    const now = new Date();
    const actor = { id: user.id, name: user.name || "Unknown" };
    const db = await getGFWLDatabase();
    await db.collection("Games").updateOne(
      { slug: sanitizedSlug },
      {
        $set: {
          ...changes,
          readyToPublish: missing.length === 0,
          updatedAt: now,
          updatedBy: actor.id,
          updatedByName: actor.name,
        },
        $push: {
          updateHistory: {
            updateId: `${now.getTime()}-${sanitizedSlug}`,
            timestamp: now,
            submitter: actor,
            reviewer: actor,
            fields: changed,
            updateType: "adminEdit",
            notes: "Edited directly by an admin",
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      }
    );

    for (const field of changed) {
      if (!isCorrectionField(field)) continue;
      await logAdminChange(user, {
        field,
        title: String(merged.title || sanitizedSlug),
        slug: sanitizedSlug,
        oldValue: logValue(current[field]),
        newValue: logValue(changes[field]),
      });
    }

    revalidatePath("/dashboard/games");
    revalidateGameDerivedPaths(sanitizedSlug);
    triggerPusherEvent(PUSHER_EVENTS.GAME_UPDATED, { slug: sanitizedSlug });
    triggerPusherEvent(PUSHER_EVENTS.GAMES_UPDATED);

    return NextResponse.json({ success: true, changed });
  } catch (error) {
    safeLog.error("Error editing game:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
