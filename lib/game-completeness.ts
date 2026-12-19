/** What a game page needs, shared by the dashboard and the server. */

interface GameDetails {
  title?: unknown;
  releaseDate?: unknown;
  developer?: unknown;
  publisher?: unknown;
  imageUrl?: unknown;
  description?: unknown;
  genres?: unknown;
  platforms?: unknown;
}

/** Without these a game can't go public. */
const REQUIRED: [keyof GameDetails, string][] = [
  ["title", "title"],
  ["releaseDate", "release date"],
  ["developer", "developer"],
  ["publisher", "publisher"],
];

/** Worth having. A game can go public without them. */
const RECOMMENDED: [keyof GameDetails, string][] = [
  ["imageUrl", "cover image"],
  ["description", "description"],
  ["genres", "genres"],
  ["platforms", "platforms"],
];

const isBlank = (value: unknown) =>
  Array.isArray(value) ? value.length === 0 : !value;

const missing = (game: GameDetails, fields: [keyof GameDetails, string][]) =>
  fields.filter(([key]) => isBlank(game[key])).map(([, label]) => label);

// Takes a game from anywhere, including a raw database document.
export const missingRequired = (game: object) =>
  missing(game as GameDetails, REQUIRED);

export const missingRecommended = (game: object) =>
  missing(game as GameDetails, RECOMMENDED);
