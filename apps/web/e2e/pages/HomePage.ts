import type { Page } from '@playwright/test';

import { getSharedLocators } from './shared/Shared';

export const getHomePage = (page: Page) => {
  const shared = getSharedLocators(page);

  return {
    ...shared,

    homeArticles: page.getByTestId('home-articles'),
    articleCarousel: page.getByTestId('article-carousel'),
    articleTrack: page.getByTestId('article-carousel').locator('ul'),
    articlesPrevious: page.getByRole('button', { name: 'Previous articles' }),
    articlesNext: page.getByRole('button', { name: 'Next articles' }),
    articlesArchiveLink: page.getByTestId('articles-archive-link'),
    landingHero: page.getByTestId('landing-hero'),
    painMeter: page.getByTestId('pain-meter'),
    painMeterCount: page.getByTestId('pain-meter-count'),
    painMeterRating: page.getByTestId('pain-meter-rating'),
    turnOffExperiments: page
      .getByTestId('landing-hero')
      .getByRole('button', { name: 'Turn it all off' }),
    heroToggleAllOn: page
      .getByTestId('landing-hero')
      .getByRole('button', { name: 'Turn it all on' }),
    experimentWall: page.getByTestId('experiment-wall'),
    experimentCells: page.getByTestId('experiment-cell'),
    experimentInspector: page.getByTestId('experiment-inspector'),
    experienceDistrict: page.getByTestId('experience-district'),
    experienceCards: page.getByTestId('experience-card'),
    landingOutro: page.getByTestId('landing-outro'),
    landingOutroWave: page.getByTestId('landing-outro').locator('svg'),
    outroTurnOn: page
      .getByTestId('landing-outro')
      .getByRole('button', { name: 'Turn it all on' }),
    shortsSection: page.getByTestId('home-shorts'),
    shortsTrack: page.getByTestId('home-shorts').locator('ul'),
    shortsArchiveLink: page.getByTestId('shorts-archive-link'),
    shortItems: page.getByTestId('home-shorts').getByTestId('short-card'),
    shortsPrevious: page.getByRole('button', { name: 'Previous shorts' }),
    shortsNext: page.getByRole('button', { name: 'Next shorts' }),

    goto: async () => {
      await page.goto('/en');
      await page
        .locator('[data-testid="experiment-wall"][data-hydrated="true"]')
        .waitFor();
    },
  };
};
