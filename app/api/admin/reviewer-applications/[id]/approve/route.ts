import { NextRequest, NextResponse } from "next/server";
import {
  approveReviewerApplication,
  getReviewerApplicationById,
  getUserById,
} from "@/lib/crowdsource-service-mongodb";
import { requireAdmin } from "@/lib/api-auth";
import { ReviewerApplication } from "@/types/crowdsource";
import {
  safeLog,
  sanitizeString,
  rateLimiters,
  getClientIdentifier,
} from "@/lib/security";
import { validateCSRFToken } from "@/lib/csrf";
import { notifyReviewerApplicationReviewed } from "@/lib/discord-webhook";
import { triggerPusherEvent, PUSHER_EVENTS } from "@/lib/pusher-server";

// POST - Approve a reviewer application (admin only)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const { session, user } = auth;

    const identifier = getClientIdentifier(request, user.id);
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

    const { id } = await params;
    const sanitizedId = sanitizeString(id, 50);
    const adminNotes = body.adminNotes
      ? sanitizeString(String(body.adminNotes), 1000)
      : undefined;

    // Check if application exists
    const application = await getReviewerApplicationById(sanitizedId);
    if (!application) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    // Check if already processed
    if (application.status !== "pending") {
      return NextResponse.json(
        { error: "Application has already been processed" },
        { status: 400 }
      );
    }

    // Approving sets the role to reviewer, which must never be a step down
    const applicant = await getUserById(application.userId);
    if (applicant?.role === "admin" || applicant?.role === "openlive") {
      const held =
        applicant.role === "admin" ? "an admin" : "an OpenLIVE developer";
      return NextResponse.json(
        {
          error: `This person is already ${held}, so approving would lower their role. Reject the application instead.`,
        },
        { status: 409 }
      );
    }

    // Things can change while an application waits
    if (applicant?.status !== "active") {
      return NextResponse.json(
        {
          error:
            "This account is no longer active, so it can't be made a reviewer. Reject the application instead.",
        },
        { status: 409 }
      );
    }

    // Approve application
    await approveReviewerApplication(
      sanitizedId,
      user.id,
      user.name,
      adminNotes
    );

    // Get updated application to check for discordMessageIds
    const updatedApplication = await getReviewerApplicationById(sanitizedId);

    // Send Discord notification (non-blocking)
    // Update existing webhook messages if message IDs exist, otherwise create new messages
    // Support both old format (single message ID) and new format (array of message IDs)
    if (updatedApplication) {
      const appWithExtras = updatedApplication as ReviewerApplication & {
        discordMessageIds?: (string | null)[];
        discordMessageId?: string;
      };
      const rawMessageIds = appWithExtras.discordMessageIds || 
                           (appWithExtras.discordMessageId ? [appWithExtras.discordMessageId] : null);
      
      // Filter out null values and convert to string[] if it's an array
      const discordMessageIds: string | string[] | null = rawMessageIds 
        ? (Array.isArray(rawMessageIds) 
            ? (rawMessageIds.filter((id): id is string => id !== null) as string[])
            : rawMessageIds)
        : null;
      
      notifyReviewerApplicationReviewed(
        {
          id: updatedApplication.id,
          userName: updatedApplication.userName || "Unknown",
          userEmail: updatedApplication.userEmail || "",
          status: "approved",
          reviewedByName: user.name || "Unknown",
          adminNotes: adminNotes || undefined,
        },
        discordMessageIds
      ).catch((error) => {
        safeLog.error("Failed to send Discord notification:", error);
      });
    }

    triggerPusherEvent(PUSHER_EVENTS.REVIEWER_APPLICATIONS_UPDATED);
    triggerPusherEvent(PUSHER_EVENTS.USERS_UPDATED, {
      userId: application.userId,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    safeLog.error("Error approving reviewer application:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

