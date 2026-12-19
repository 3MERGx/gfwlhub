import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getGFWLDatabase } from "@/lib/mongodb";
import { requireAdmin } from "@/lib/api-auth";
import { validateCSRFToken } from "@/lib/csrf";
import { safeLog, sanitizeString, rateLimiters, getClientIdentifier } from "@/lib/security";
import { toObjectId } from "@/lib/mongo-sanitize";
import { restoreDeletedFaq } from "@/lib/faq-trash";
import { triggerPusherEvent, PUSHER_EVENTS } from "@/lib/pusher-server";
import { faqTitle, logAdminChange } from "@/lib/admin-audit";

// POST - Put a deleted FAQ back (admin only)
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const identifier = getClientIdentifier(request, auth.session.user.id);
    if (!rateLimiters.admin.isAllowed(identifier)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    if (!(await validateCSRFToken(request.headers.get("X-CSRF-Token")))) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await request.json();
    const objectId = toObjectId(sanitizeString(String(body?.id || ""), 50));
    if (!objectId) {
      return NextResponse.json({ error: "Invalid FAQ ID" }, { status: 400 });
    }

    const db = await getGFWLDatabase();
    if (!(await restoreDeletedFaq(db, objectId))) {
      return NextResponse.json({ error: "FAQ not found" }, { status: 404 });
    }

    const faq = await db.collection("faqs").findOne({ _id: objectId });
    if (faq) {
      await logAdminChange(auth.user, {
        field: "faq",
        title: faqTitle(faq.question),
        slug: "faq",
        oldValue: "Deleted",
        newValue: [faq.question, faq.answer],
      });
    }

    revalidatePath("/faq");
    revalidatePath("/");
    triggerPusherEvent(PUSHER_EVENTS.FAQ_UPDATED);

    return NextResponse.json({ success: true });
  } catch (error) {
    safeLog.error("Error restoring FAQ:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
