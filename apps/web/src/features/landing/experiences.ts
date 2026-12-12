export const EXPERIENCE_CATEGORIES = ['growth', 'arcade'] as const;

export type ExperienceCategory = (typeof EXPERIENCE_CATEGORIES)[number];

export type LandingExperience = {
  id: string;
  category: ExperienceCategory;
  hrefFor: RouteAliasParams;
  labelKey: AppTranslationKey;
  blurbKey: AppTranslationKey;
};

/**
 * The fixed "district" of satirical products and side quests. Titles reuse the
 * navigation labels; only the one-line pitches live in the landing namespace.
 */
export const LANDING_EXPERIENCES = [
  {
    id: 'dilf',
    category: 'growth',
    hrefFor: 'dilf',
    labelKey: 'common.navigation.dilf',
    blurbKey: 'landing.experiences.items.dilf.blurb',
  },
  {
    id: 'only-spams',
    category: 'growth',
    hrefFor: 'only-spams',
    labelKey: 'common.navigation.onlySpams',
    blurbKey: 'landing.experiences.items.onlySpams.blurb',
  },
  {
    id: 'flaim-a-phone',
    category: 'growth',
    hrefFor: 'flaim-a-phone',
    labelKey: 'common.navigation.flaimAPhone',
    blurbKey: 'landing.experiences.items.flaimAPhone.blurb',
  },
  {
    id: 'plans',
    category: 'growth',
    hrefFor: 'plans',
    labelKey: 'common.navigation.plans',
    blurbKey: 'landing.experiences.items.plans.blurb',
  },
  {
    id: 'egg-tower',
    category: 'arcade',
    hrefFor: 'games.egg-tower',
    labelKey: 'common.navigation.eggTower',
    blurbKey: 'landing.experiences.items.eggTower.blurb',
  },
  {
    id: 'hot-things',
    category: 'arcade',
    hrefFor: 'hot-things',
    labelKey: 'common.navigation.hotThings',
    blurbKey: 'landing.experiences.items.hotThings.blurb',
  },
  {
    id: 'achievements',
    category: 'arcade',
    hrefFor: 'achievements',
    labelKey: 'common.navigation.achievements',
    blurbKey: 'landing.experiences.items.achievements.blurb',
  },
] as const satisfies readonly LandingExperience[];
