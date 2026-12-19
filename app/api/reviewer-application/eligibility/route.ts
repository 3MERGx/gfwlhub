import { NextResponse } from "next/server";
import {
  canReapplyForReviewer,
  getUserEligibilityDetails,
} from "@/lib/crowdsource-service-mongodb";
import { REVIEWER_APPLICATION_CONFIG } from "@/lib/reviewer-application-config";
import { safeLog } from "@/lib/security";
import { requireSession } from "@/lib/api-auth";

// GET - Get user's eligibility status
export async function GET() {
  try {
    const auth = await requireSession();
    if (!auth.ok) return auth.response;

    const [eligibility, reapply] = await Promise.all([
      getUserEligibilityDetails(auth.user.id),
      canReapplyForReviewer(auth.user.id),
    ]);
    return NextResponse.json({
      ...eligibility,
      requirements: {
        accountAgeDays: REVIEWER_APPLICATION_CONFIG.MIN_ACCOUNT_AGE_DAYS,
        accepted: REVIEWER_APPLICATION_CONFIG.MIN_CORRECTIONS_ACCEPTED,
        approvalRate: REVIEWER_APPLICATION_CONFIG.MIN_APPROVAL_RATE,
      },
      // Set while a rejection's waiting period is still running
      daysUntilReapply: reapply.daysUntilReapply,
    });
  } catch (error) {
    safeLog.error("Error fetching eligibility:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
