import { GLOBALS_UPDATED, SET_GLOBALS } from 'storybook/internal/core-events';
import { addons } from 'storybook/manager-api';
import { themes } from 'storybook/theming';

type ThemePreference = 'system' | 'light' | 'dark';
type GlobalsPayload = {
  globals?: {
    theme?: string;
  };
};

const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';
const darkSchemeQuery = window.matchMedia(DARK_SCHEME_QUERY);
let preference: ThemePreference = 'system';

const isThemePreference = (value: unknown): value is ThemePreference =>
  value === 'system' || value === 'light' || value === 'dark';

const applyManagerTheme = () => {
  const resolved =
    preference === 'system'
      ? darkSchemeQuery.matches
        ? 'dark'
        : 'light'
      : preference;

  addons.setConfig({
    theme: resolved === 'dark' ? themes.dark : themes.light,
  });
};

const updatePreference = (value: unknown) => {
  if (!isThemePreference(value)) {
    return;
  }

  preference = value;
  applyManagerTheme();
};

applyManagerTheme();
darkSchemeQuery.addEventListener('change', () => {
  if (preference === 'system') {
    applyManagerTheme();
  }
});

addons.ready().then((channel) => {
  channel.on(GLOBALS_UPDATED, (payload: GlobalsPayload) => {
    updatePreference(payload.globals?.theme);
  });
  channel.on(SET_GLOBALS, (payload: GlobalsPayload) => {
    updatePreference(payload.globals?.theme);
  });
});
