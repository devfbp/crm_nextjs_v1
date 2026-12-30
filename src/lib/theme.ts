export type Theme = "light" | "dark";

// The choice is kept in a cookie (not localStorage) so the server renders the
// right theme straight away: no flash of the wrong colours on page load.
export const THEME_COOKIE = "theme";

export function resolveTheme(saved?: string): Theme {
  if (saved === "light" || saved === "dark") return saved;
  return process.env.NEXT_PUBLIC_DEFAULT_THEME === "dark" ? "dark" : "light";
}
