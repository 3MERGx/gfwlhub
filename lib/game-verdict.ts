import type { Game } from "@/data/games";

export interface GameVerdict {
  tone: "good" | "warn" | "bad";
  title: string;
  detail: string;
}

/**
 * The one-line answer to "can I play this today?" shown at the top of a game
 * page. The "keygen" covers every legacy 5x5 title, per-title games case by
 * case, and never SSA titles.
 */
export function getGameVerdict(game: Game): GameVerdict {
  const alternative = game.communityAlternativeName?.trim();
  const remaster = game.remasteredName?.trim()
    ? `${game.remasteredName.trim()}${
        game.remasteredPlatform ? ` on ${game.remasteredPlatform}` : ""
      }`
    : "";
  const originalUnplayable =
    !!game.isUnplayable || game.playabilityStatus === "unplayable";

  if (originalUnplayable) {
    const detail = "The original can't be played as released.";
    if (alternative) {
      return { tone: "warn", title: `Play it through ${alternative}`, detail };
    }
    if (remaster) {
      return { tone: "warn", title: `Play ${remaster}`, detail };
    }
    return {
      tone: "bad",
      title: "Not playable right now",
      detail: `${detail} There's no community fix yet.`,
    };
  }

  if (game.activationType === "SSA") {
    const detail =
      "The 5x5 keygen doesn't cover SSA titles, but a brand-new, unused activation code for this game still works.";
    const other = alternative || remaster;
    return {
      tone: "warn",
      title: other
        ? `Play it through ${other}`
        : "Needs an unused activation code",
      detail,
    };
  }

  if (game.status === "unsupported") {
    return {
      tone: "bad",
      title: "No working fix yet",
      detail: "We haven't confirmed a way to play this one.",
    };
  }

  if (game.activationType === "Legacy (Per-Title)") {
    return {
      tone: "warn",
      title: "Activation is case by case",
      detail:
        game.status === "supported"
          ? "The 5x5 keygen doesn't work for every per-title game. This one is listed as supported."
          : "The 5x5 keygen doesn't work for every per-title game, and this one isn't confirmed yet.",
    };
  }

  if (game.status === "testing") {
    return {
      tone: "warn",
      title: "Still being tested",
      detail:
        "The 5x5 keygen activates legacy 5x5 titles, but this game isn't confirmed working yet.",
    };
  }

  return {
    tone: "good",
    title: "Playable today",
    detail: alternative
      ? `Use ${alternative}, or activate the original with the 5x5 keygen.`
      : "Activate it with the 5x5 keygen.",
  };
}
