/**
 * OpenLIVE status board: shared by the editor, the API and the game page.
 * OpenLIVE is a separate project, so none of this touches a game's own
 * GFWL status or activation type.
 */

export const OPENLIVE_FEATURES = [
  { key: "signIn", label: "Sign-in and profiles" },
  { key: "singleplayer", label: "Singleplayer" },
  { key: "multiplayer", label: "Multiplayer" },
  { key: "coop", label: "Co-op" },
  { key: "invites", label: "Invites" },
  { key: "messages", label: "Messages" },
  { key: "achievements", label: "Achievements" },
  { key: "leaderboards", label: "Leaderboards" },
] as const;

export type OpenLiveFeature = (typeof OPENLIVE_FEATURES)[number]["key"];

/** For the whole game. "unsupported" means OpenLIVE won't run it. */
export const OPENLIVE_OVERALL_STATUSES = [
  "works",
  "partial",
  "broken",
  "unsupported",
  "untested",
] as const;

/** For a single feature. "na" means the game doesn't have it. */
export const OPENLIVE_FEATURE_STATUSES = [
  "works",
  "partial",
  "broken",
  "untested",
  "na",
] as const;

export type OpenLiveOverall = (typeof OPENLIVE_OVERALL_STATUSES)[number];
export type OpenLiveFeatureStatus = (typeof OPENLIVE_FEATURE_STATUSES)[number];
export type OpenLiveStatus = OpenLiveOverall | OpenLiveFeatureStatus;

export const OPENLIVE_STATUS_LABELS: Record<OpenLiveStatus, string> = {
  works: "Works",
  partial: "Partly works",
  broken: "Not working",
  unsupported: "Not supported",
  untested: "Not tested",
  na: "Not in this game",
};

export const OPENLIVE_NOTE_MAX = 300;

export interface OpenLiveValue {
  overall: OpenLiveOverall;
  features: Record<OpenLiveFeature, OpenLiveFeatureStatus>;
  note: string;
}

export interface OpenLiveEntry extends OpenLiveValue {
  slug: string;
  updatedAt: string;
}

export function emptyOpenLiveFeatures(): Record<
  OpenLiveFeature,
  OpenLiveFeatureStatus
> {
  return Object.fromEntries(
    OPENLIVE_FEATURES.map(({ key }) => [key, "untested"])
  ) as Record<OpenLiveFeature, OpenLiveFeatureStatus>;
}

const isOverall = (value: unknown): value is OpenLiveOverall =>
  (OPENLIVE_OVERALL_STATUSES as readonly unknown[]).includes(value);

const isFeatureStatus = (value: unknown): value is OpenLiveFeatureStatus =>
  (OPENLIVE_FEATURE_STATUSES as readonly unknown[]).includes(value);

/**
 * Checks a save request. `overall: "none"` means take the game off the board
 * (value null). Anything outside the known features and statuses is rejected.
 */
export function parseOpenLiveInput(
  body: unknown
): { ok: true; value: OpenLiveValue | null } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Invalid request" };
  }
  const { overall, features, note } = body as Record<string, unknown>;

  if (overall === "none") return { ok: true, value: null };
  if (!isOverall(overall)) {
    return { ok: false, error: "Invalid overall status" };
  }

  const parsed = emptyOpenLiveFeatures();
  if (features !== undefined) {
    if (!features || typeof features !== "object" || Array.isArray(features)) {
      return { ok: false, error: "Invalid features" };
    }
    for (const [key, value] of Object.entries(features)) {
      if (!OPENLIVE_FEATURES.some((feature) => feature.key === key)) {
        return { ok: false, error: "Unknown feature" };
      }
      if (!isFeatureStatus(value)) {
        return { ok: false, error: "Invalid feature status" };
      }
      parsed[key as OpenLiveFeature] = value;
    }
  }

  if (note !== undefined && typeof note !== "string") {
    return { ok: false, error: "Invalid note" };
  }
  const text = (note ?? "")
    .replace(/[\x00-\x1F\x7F]+/g, " ")
    .trim()
    .slice(0, OPENLIVE_NOTE_MAX);

  return { ok: true, value: { overall, features: parsed, note: text } };
}
