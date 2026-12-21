import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { internalError, jsonError } from "@/lib/api-error";
import { readCsrfToken, validateCSRFToken } from "@/lib/csrf";
import { canSubmitCorrections } from "@/lib/crowdsource-service-mongodb";
import { getClientIdentifier, rateLimiters, sanitizeString } from "@/lib/security";
import { translateToEnglish } from "@/lib/translation";
import { LANGUAGE_CHOICES } from "@/lib/translation-shared";

// POST - Translate the text of a submission to English before it is sent
export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    if (!rateLimiters.api.isAllowed(getClientIdentifier(request, auth.user.id))) {
      return jsonError("Too many requests. Please try again later.", 429);
    }
    if (!canSubmitCorrections(auth.user)) {
      return jsonError("Your account is not permitted to submit content", 403);
    }

    const body = await request.json();
    if (!(await validateCSRFToken(readCsrfToken(request, body)))) {
      return jsonError("Invalid CSRF token", 403);
    }
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
      return jsonError("Nothing to translate, or too much at once", 400);
    }

    const entries = body.items.map((item: Record<string, unknown>) => ({
      field: sanitizeString(String(item?.field || ""), 100),
      text: sanitizeString(String(item?.text || ""), 5000),
      from: LANGUAGE_CHOICES.includes(String(item?.from)) ? String(item.from) : undefined,
    }));

    return NextResponse.json({ results: await translateToEnglish(auth.user.id, entries) });
  } catch (error) {
    return internalError("Error translating submission:", error);
  }
}
