import type { Page } from '@playwright/test';

export const getHeader = (page: Page) => {
  const header = page.getByRole('banner');

  return {
    header,
    activeMenuItem: page.locator('[aria-current="page"]'),
    searchForm: header.getByRole('search'),
    themeSelect: header.getByTestId('theme-select'),

    menuItem: {
      // Main menu
      home: header.getByRole('link', { name: 'Home' }),
      articles: header.getByRole('link', { name: 'Articles' }),
      hotThings: header.getByRole('link', { name: 'Hot things' }),
      dilf: header.getByRole('link', { name: 'DILF' }),
      donate: header.getByRole('link', { name: 'Donate' }),
      about: header.getByRole('link', { name: 'About' }),
      contact: header.getByRole('link', { name: 'Contact' }),

      // Account menu
      achievements: header.getByRole('link', { name: 'Achievements' }),
      experiments: page.getByRole('link', { name: 'Experiments', exact: true }),
      settings: header.getByRole('link', { name: 'Settings' }),
      login: header.getByRole('link', { name: 'Login' }),
    },
  };
};
