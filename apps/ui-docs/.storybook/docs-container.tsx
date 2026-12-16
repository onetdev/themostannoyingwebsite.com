import {
  DocsContainer,
  type DocsContainerProps,
} from '@storybook/addon-docs/blocks';
import { type PropsWithChildren, useEffect, useState } from 'react';
import { GLOBALS_UPDATED, SET_GLOBALS } from 'storybook/internal/core-events';
import { themes } from 'storybook/theming';

import {
  applyThemeToDocument,
  DARK_SCHEME_QUERY,
  isThemePreference,
  resolveTheme,
  type ThemePreference,
} from './theme-decorator';

type GlobalsPayload = {
  globals?: {
    theme?: unknown;
  };
};

type ThemeDocsContainerProps = PropsWithChildren<DocsContainerProps>;

const getThemeFromPayload = (payload: unknown): ThemePreference | undefined => {
  if (typeof payload !== 'object' || payload === null) {
    return undefined;
  }

  const theme = (payload as GlobalsPayload).globals?.theme;
  return isThemePreference(theme) ? theme : undefined;
};

const getPreferenceFromUrl = (): ThemePreference | undefined => {
  const rawGlobals = new URLSearchParams(window.location.search).get('globals');
  if (!rawGlobals) {
    return undefined;
  }

  for (const pair of rawGlobals.split(/[;,]/)) {
    const [key, value] = pair.split(':');
    if (key === 'theme' && isThemePreference(value)) {
      return value;
    }
  }

  return undefined;
};

const getInitialPreference = (
  context: DocsContainerProps['context'],
): ThemePreference => {
  try {
    const story = context.storyById();
    const theme = context.getStoryContext(story).globals?.theme;
    if (isThemePreference(theme)) {
      return theme;
    }
  } catch {
    // Docs-only entries do not always resolve a primary story.
  }

  const fromChannel =
    getThemeFromPayload(context.channel.last(GLOBALS_UPDATED)) ??
    getThemeFromPayload(context.channel.last(SET_GLOBALS));

  return fromChannel ?? getPreferenceFromUrl() ?? 'system';
};

/**
 * The preview theme decorator only runs around stories, not docs pages. A
 * custom docs container mirrors the same resolved `data-theme` and tells
 * Storybook's docs theme which palette to use so token-based MDX pages match
 * the active toolbar preference in light and dark.
 */
export function ThemeDocsContainer({
  context,
  children,
}: ThemeDocsContainerProps) {
  const [preference, setPreference] = useState<ThemePreference>(() =>
    getInitialPreference(context),
  );

  useEffect(() => {
    const channel = context.channel;
    const onGlobals = (payload: GlobalsPayload) => {
      const theme = payload.globals?.theme;
      if (isThemePreference(theme)) {
        setPreference(theme);
      }
    };

    channel.on(GLOBALS_UPDATED, onGlobals);
    channel.on(SET_GLOBALS, onGlobals);

    return () => {
      channel.removeListener(GLOBALS_UPDATED, onGlobals);
      channel.removeListener(SET_GLOBALS, onGlobals);
    };
  }, [context.channel]);

  useEffect(() => {
    applyThemeToDocument(preference);

    if (preference !== 'system') {
      return;
    }

    const mediaQuery = window.matchMedia(DARK_SCHEME_QUERY);
    const onSchemeChange = () => applyThemeToDocument(preference);
    mediaQuery.addEventListener('change', onSchemeChange);

    return () => mediaQuery.removeEventListener('change', onSchemeChange);
  }, [preference]);

  const resolvedTheme = resolveTheme(preference);

  return (
    <DocsContainer context={context} theme={themes[resolvedTheme]}>
      {children}
    </DocsContainer>
  );
}
