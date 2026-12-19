import { NextResponse } from "next/server";
import { requireOpenLive } from "@/lib/api-auth";
import { getOpenLiveEntries } from "@/lib/openlive";
import { safeLog } from "@/lib/security";

/** Every game's OpenLIVE status, for the editor. */
export async function GET() {
  try {
    const auth = await requireOpenLive();
    if (!auth.ok) return auth.response;

    return NextResponse.json(
      { entries: await getOpenLiveEntries() },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    safeLog.error("Error fetching OpenLIVE status:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
