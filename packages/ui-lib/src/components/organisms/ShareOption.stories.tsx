import type { Meta, StoryObj } from '@storybook/react';

import { ShareOption } from './ShareOption';

const meta = {
  title: 'Organisms/ShareOption',
  component: ShareOption,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Icon-only share link styled as an outline icon button. Absolute `http(s)` URLs open in a new tab with `noopener noreferrer`; relative and other hrefs stay in the current tab. `icon` maps to a current Icon alias key, and `label` supplies both the accessible name and the link title.',
      },
    },
  },
} satisfies Meta<typeof ShareOption>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ExternalLink: Story = {
  args: {
    href: 'https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fthemostannoyingwebsite.com',
    icon: 'facebook',
    label: 'Share on Facebook',
  },
};

export const InternalLink: Story = {
  args: {
    href: '/share',
    icon: 'share',
    label: 'Share',
  },
};

export const AllOptions: Story = {
  args: {
    href: 'https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fthemostannoyingwebsite.com',
    icon: 'facebook',
    label: 'Facebook',
  },
  render: () => (
    <div className="flex items-center gap-3">
      <ShareOption
        href="https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fthemostannoyingwebsite.com"
        icon="facebook"
        label="Facebook"
      />
      <ShareOption
        href="https://twitter.com/intent/tweet?url=https%3A%2F%2Fthemostannoyingwebsite.com"
        icon="xTwitter"
        label="X (Twitter)"
      />
      <ShareOption href="mailto:?subject=Share" icon="email" label="Email" />
      <ShareOption href="/share" icon="share" label="Share" />
    </div>
  ),
};
