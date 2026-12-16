import type searchEnLocale from './i18n/en';

export type SearchI18nShape = typeof searchEnLocale;

declare global {
  interface AppEvents {
    'global-search:query': {
      query: string;
    };
  }
}
