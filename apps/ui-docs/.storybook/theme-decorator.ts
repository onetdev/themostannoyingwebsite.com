import { DecoratorHelpers } from '@storybook/addon-themes';
import type { Decorator } from '@storybook/react';
import { useEffect } from 'storybook/preview-api';

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type ResolvedTheme = Exclude<ThemePreference, 'system'>;

export const DEFAULT_THEME: ThemePreference = 'system';
export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

export const isThemePreference = (value: unknown): value is ThemePreference =>
  typeof value === 'string' &&
  (THEME_PREFERENCES as readonly string[]).includes(value);

export const resolveTheme = (preference: ThemePreference): ResolvedTheme => {
  if (preference !== 'system') {
    return preference;
  }

  return window.matchMedia(DARK_SCHEME_QUERY).matches ? 'dark' : 'light';
};

export const applyThemeToDocument = (preference: ThemePreference) => {
  document.documentElement.setAttribute('data-theme', resolveTheme(preference));
};

type ThemesParameters = {
  themes?: {
    themeOverride?: string;
  };
};

/**
 * Storybook's stock theme decorator maps toolbar values straight to
 * `data-theme`. The app's preference model has a third `system` state that
 * resolves before hitting the DOM (ADR 38), so mirror that behavior here:
 * the toolbar exposes System / Light / Dark and `<html data-theme>` always
 * holds a concrete `light` or `dark`.
 */
export const withThemeByDataAttribute: Decorator = (() => {
  DecoratorHelpers.initializeThemeState([...THEME_PREFERENCES], DEFAULT_THEME);

  return (storyFn, context) => {
    const override = (context.parameters as ThemesParameters).themes
      ?.themeOverride;
    const selected = DecoratorHelpers.pluckThemeFromContext(context);
    const preference = isThemePreference(override)
      ? override
      : isThemePreference(selected)
        ? selected
        : DEFAULT_THEME;

    // Apply synchronously so the first paint never uses the previous scheme.
    applyThemeToDocument(preference);

    useEffect(() => {
      if (preference !== 'system') {
        return;
      }

      const mediaQuery = window.matchMedia(DARK_SCHEME_QUERY);
      const onSchemeChange = () => applyThemeToDocument(preference);
      mediaQuery.addEventListener('change', onSchemeChange);

      return () => mediaQuery.removeEventListener('change', onSchemeChange);
    }, [preference]);

    return storyFn();
  };
})();
