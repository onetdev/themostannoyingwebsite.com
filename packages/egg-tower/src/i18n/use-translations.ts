'use client';

import type { NestedKeyOf } from 'use-intl';
import { useTranslations as useIntlTranslations } from 'use-intl';
import type en from './en';

export type EggTowerMessages = typeof en;

/** Leaf key path inside the package-owned `eggTower` message bundle. */
export type EggTowerMessageKey = NestedKeyOf<EggTowerMessages>;

export type EggTowerTranslator = (
  key: EggTowerMessageKey,
  values?: Record<string, unknown>,
) => string;

/**
 * Typed access to the package-owned `eggTower` namespace.
 *
 * Mirrors `use-intl`/`next-intl`'s `useTranslations` without a namespace
 * argument. Hosts provide the messages through `IntlProvider` (the web app via
 * `NextIntlClientProvider`, the harness through `use-intl` directly), so the
 * package never declares a global `use-intl` message shape that could clash
 * with the app's own `next-intl` augmentation.
 */
export function useTranslations(): EggTowerTranslator {
  return useIntlTranslations('eggTower') as unknown as EggTowerTranslator;
}
