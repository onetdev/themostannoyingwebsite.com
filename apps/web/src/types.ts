import type Emittery from 'emittery';
import type { MessageKeys, NestedKeyOf } from 'next-intl';
import type englishShape from '@/i18n/messages/en';
import type { InteractionEvent } from '@/platform/telemetry/types';
import type i18nConfig from '@/root/i18n.config';
import type { RouteAlias } from './schemas';

declare global {
  type AppTheme = 'light' | 'dark' | 'system';
  type AppLocale = (typeof i18nConfig)['locales'][number];
  type AppSupportedLocale = (typeof i18nConfig)['allLocales'][number];
  type AppTranslationShape = typeof englishShape;
  type AppTranslationKey = MessageKeys<
    AppTranslationShape,
    NestedKeyOf<AppTranslationShape>
  >;

  type DeepPartial<T> = {
    [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
  };

  // biome-ignore lint/suspicious/noExplicitAny: Inferring useTranslations() return type is not enough :(
  type ZodTranslator = (key: AppTranslationKey, values?: any) => string;

  // biome-ignore lint/suspicious/noExplicitAny: Just to avoid any in other places, we use this explicit alias.
  type TypeNarrowArg = any;

  type CaptchaFormInputs = {
    captcha: string;
  };

  export type PagedList<T> = {
    items: T[];
    total: number;
    take: number;
    skip: number;
  };

  type RouteAliasParams =
    | Exclude<RouteAlias, 'article.single' | 'author.single'>
    | { alias: 'article.single'; params: { slug: string } }
    | { alias: 'author.single'; params: { slug: string } }
    | { raw: string };

  type NextPageParams = {
    locale: AppLocale;
  };

  type NextPageProps<T extends {} = object> = {
    params: Promise<T & NextPageParams>;
  };

  type RuntimeAllocationPriority = 'low' | 'high';

  interface AppEvents {
    'navigation:changed': {
      path: string;
    };
    'route:visit': {
      route: RouteAlias;
    };
    'global-text:copied': never;
    'exit-prompt:shown': never;
    'ui:modal:dismiss-signaled': never;
    'ui:newsletter-modal:show': never;
    'telemetry:event': InteractionEvent;
    'runtime:resource-active': {
      name: string;
      allocationPriority: RuntimeAllocationPriority;
    };
    'runtime:resource-inactive': {
      name: string;
      allocationPriority: RuntimeAllocationPriority;
    };
  }

  interface Window {
    maw?: {
      _emit?: Emittery<AppEvents>['emit'];
      _on?: Emittery<AppEvents>['on'];
      /** Local debugging handle for the interaction tracker (no network). */
      tracker?: {
        history: () => readonly InteractionEvent[];
        setEnabled: (enabled: boolean) => void;
        isEnabled: () => boolean;
        flush: () => void;
        /** Action elements that would emit without a `data-track-section`. */
        auditScopes: () => Element[];
        /** Impression elements that would emit without a `data-track-section`. */
        auditImpressions: () => Element[];
      };
    };
  }
}

declare module 'next-intl' {
  interface AppConfig {
    Messages: typeof englishShape;
    Locale: AppLocale;
  }
}
