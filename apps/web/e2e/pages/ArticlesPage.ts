import type { Page } from '@playwright/test';

import { getSharedLocators } from './shared/Shared';

export const getArticlesPage = (page: Page) => {
  const shared = getSharedLocators(page);

  return {
    ...shared,

    headline: page.getByRole('heading', { level: 1, name: 'Articles' }),
    featuredBlock: page.getByTestId('articles-featured'),
    featuredArticle: page.getByTestId('articles-featured-cover'),
    sidebar: page.getByTestId('articles-sidebar'),
    sidebarItems: page.getByTestId('articles-sidebar-item'),
    articleList: page.getByTestId('articles-list'),
    articleItems: page.getByTestId('articles-list-item'),
    pageInfo: page.getByTestId('articles-page-info'),
    pagination: page.getByTestId('pagination'),
    currentPage: page.getByTestId('pagination-current'),
    pageLinks: page.getByTestId('pagination-page'),
    previousPage: page.getByTestId('pagination-previous'),
    nextPage: page.getByTestId('pagination-next'),

    goto: async () => {
      await page.goto('/en/articles');
    },
  };
};
