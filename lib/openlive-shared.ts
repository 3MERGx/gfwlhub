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

export const OPENLIVE_STATUSES = [
  "works",
  "partial",
  "broken",
  "untested",
  "na",
] as const;

export type OpenLiveStatus = (typeof OPENLIVE_STATUSES)[number];
/** "na" only makes sense for a single feature, not for the whole game. */
export type OpenLiveOverall = Exclude<OpenLiveStatus, "na">;

export const OPENLIVE_STATUS_LABELS: Record<OpenLiveStatus, string> = {
  works: "Works",
  partial: "Partly works",
  broken: "Not working",
  untested: "Not tested",
  na: "Not in this game",
};

export const OPENLIVE_NOTE_MAX = 300;

export interface OpenLiveValue {
  overall: OpenLiveOverall;
  features: Record<OpenLiveFeature, OpenLiveStatus>;
  note: string;
}

export interface OpenLiveEntry extends OpenLiveValue {
  slug: string;
  updatedAt: string;
}

export function emptyOpenLiveFeatures(): Record<OpenLiveFeature, OpenLiveStatus> {
  return Object.fromEntries(
    OPENLIVE_FEATURES.map(({ key }) => [key, "untested"])
  ) as Record<OpenLiveFeature, OpenLiveStatus>;
}

const isStatus = (value: unknown): value is OpenLiveStatus =>
  (OPENLIVE_STATUSES as readonly unknown[]).includes(value);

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
  if (!isStatus(overall) || overall === "na") {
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
      if (!isStatus(value)) {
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
