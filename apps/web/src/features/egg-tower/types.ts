import type eggTowerEnLocale from './i18n/en';

export type EggTowerI18nShape = typeof eggTowerEnLocale;

export type EggTowerAchievementEvent =
  | { kind: 'loan-paid' }
  | { kind: 'datacenter-complete' }
  | { kind: 'full-crew' }
  | { kind: 'eggs-sold'; amount: number }
  | { kind: 'customers-served'; amount: number };

declare global {
  interface AppEvents {
    'egg-tower:achievement': EggTowerAchievementEvent;
  }
}
