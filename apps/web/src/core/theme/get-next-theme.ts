const THEME_ORDER: AppTheme[] = ['system', 'light', 'dark'];

/** Cycles system -> light -> dark -> system. */
export function getNextTheme(theme: AppTheme | undefined): AppTheme {
  const currentIndex = THEME_ORDER.indexOf(theme ?? 'system');
  return THEME_ORDER[(currentIndex + 1) % THEME_ORDER.length] ?? 'system';
}
