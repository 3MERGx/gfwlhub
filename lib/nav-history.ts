// The pages visited since the site was loaded, so "back" can name the real one.
// A reload starts it over, and back links then use their fallback.
const stack: string[] = [];

export function recordPath(path: string): void {
  if (stack[stack.length - 1] === path) return;
  // Returning to the page before this one is going back, not somewhere new
  if (stack[stack.length - 2] === path) stack.pop();
  else stack.push(path);
}

export function previousPath(current: string): string | undefined {
  const index = stack.lastIndexOf(current);
  const previous = stack[index > -1 ? index - 1 : stack.length - 1];
  // Sign-in screens aren't somewhere to go back to
  return previous?.startsWith("/auth") ? undefined : previous;
}

const PAGE_NAMES: [RegExp, string][] = [
  [/^\/$/, "Home"],
  [/^\/supported-games/, "Games"],
  [/^\/games\//, "Game page"],
  [/^\/leaderboard/, "Leaderboard"],
  [/^\/profile\//, "Profile"],
  [/^\/settings/, "Settings"],
  [/^\/dashboard\/users/, "Manage users"],
  [/^\/dashboard/, "Dashboard"],
  [/^\/openlive/, "OpenLIVE"],
  [/^\/faq/, "FAQ"],
  [/^\/contact/, "Communities"],
  [/^\/download/, "Activation tool"],
  [/^\/become-reviewer/, "Become a reviewer"],
];

export function pageName(path: string): string {
  return PAGE_NAMES.find(([pattern]) => pattern.test(path))?.[1] ?? "Back";
}
