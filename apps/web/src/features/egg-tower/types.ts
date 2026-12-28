import type { EggTowerAchievementEvent } from '@maw/egg-tower';

export type { EggTowerAchievementEvent };

declare global {
  interface AppEvents {
    'egg-tower:achievement': EggTowerAchievementEvent;
  }
}
