import { NextResponse } from "next/server";
import { getGFWLDatabase } from "@/lib/mongodb";
import { requireAdmin } from "@/lib/api-auth";
import { safeLog, rateLimiters, getClientIdentifier } from "@/lib/security";
import { DELETED_FAQS } from "@/lib/faq-trash";

// GET - Recently deleted FAQs (admin only)
export async function GET(request: Request) {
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

    const db = await getGFWLDatabase();
    const deleted = await db
      .collection(DELETED_FAQS)
      .find({}, { projection: { question: 1, deletedAt: 1, deletedByName: 1 } })
      .sort({ deletedAt: -1 })
      .limit(20)
      .toArray();

    return NextResponse.json(deleted, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    safeLog.error("Error fetching deleted FAQs:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
