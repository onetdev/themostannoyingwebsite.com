import type { Meta, StoryObj } from '@storybook/react';

import { NoImageAvatar } from './NoImageAvatar';

const meta = {
  title: 'Atoms/NoImageAvatar',
  component: NoImageAvatar,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Deterministic fallback avatar for accounts, users and authors without an image. Initials come from `name`; the gradient is generated from `seed`, so the same seed always renders the same artwork in both themes.',
      },
    },
  },
} satisfies Meta<typeof NoImageAvatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    name: 'Bao Nguyen',
    seed: 'chaos-gremlin',
  },
};

export const Gallery: Story = {
  args: {
    name: 'Bao Nguyen',
    seed: 'chaos-gremlin',
  },
  render: () => (
    <div className="flex flex-wrap gap-3">
      {[
        { name: 'Aisha Rahmawati', seed: 'bright-eyed-newcomer' },
        { name: 'Bao Nguyen', seed: 'chaos-gremlin' },
        { name: 'Countess Beatrix von Harten', seed: 'old-world-connoisseur' },
        { name: 'Dana Evidence', seed: 'evidence-nerd' },
        { name: 'Sam', seed: 'single-word' },
      ].map((entry) => (
        <NoImageAvatar
          key={entry.seed}
          {...entry}
          className="size-12 text-base"
        />
      ))}
    </div>
  ),
};
