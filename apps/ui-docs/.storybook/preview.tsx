import type { Preview } from '@storybook/react';

import './global.css';
import { ThemeDocsContainer } from './docs-container';
import { withThemeByDataAttribute } from './theme-decorator';

const preview: Preview = {
  initialGlobals: {
    theme: 'system',
  },
  parameters: {
    backgrounds: {
      disable: true,
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    docs: {
      container: ThemeDocsContainer,
    },
    options: {
      storySort: {
        order: [
          'Foundations',
          [
            'Overview',
            'Contributing',
            'Theming',
            'Typography',
            'Layout',
            'Effects',
          ],
          'Atoms',
          'Molecules',
          'Organisms',
        ],
      },
    },
  },
  decorators: [withThemeByDataAttribute],
};

export default preview;
