'use client';

import type { NestedKeyOf } from 'use-intl';
import { useTranslations } from 'use-intl';
import type en from './en';

export type EggTowerMessages = typeof en;

/** Leaf key path inside the package-owned `eggTower` message bundle. */
export type EggTowerMessageKey = NestedKeyOf<EggTowerMessages>;

export type EggTowerTranslator = (
  key: EggTowerMessageKey,
  values?: Record<string, unknown>,
) => string;

/**
 * Typed accessor for the `eggTower` namespace.
 *
 * Hosts provide the messages through `IntlProvider` (the web app through
 * `NextIntlClientProvider`, the test app through `use-intl` directly), so the
 * package does not declare a global `use-intl` message shape that could clash
 * with the app's own `next-intl` augmentation.
 */
export function useT(): EggTowerTranslator {
  return useTranslations('eggTower') as unknown as EggTowerTranslator;
}
