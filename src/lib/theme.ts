/** The colour theme is a per-browser preference: a readable cookie, set by the theme button. */
export const THEME_COOKIE = 'pf_theme';

export type Theme = 'light' | 'dark';

export function themeOf(value: string | undefined): Theme {
  return value === 'dark' ? 'dark' : 'light';
}
