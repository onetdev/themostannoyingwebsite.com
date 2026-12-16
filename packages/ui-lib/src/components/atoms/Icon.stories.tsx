import type { Meta, StoryObj } from '@storybook/react';

import { ICON_ALIASES, Icon } from './Icon';

const meta = {
  title: 'Atoms/Icon',
  component: Icon,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'FontAwesome icon wrapper. All icons are addressed by an alias from `ICON_ALIASES` rather than importing FontAwesome definitions directly. Inherits `currentColor`; set a size via `className` (for example `size-4` or `text-lg`).',
      },
    },
  },
  argTypes: {
    icon: {
      control: 'select',
      options: ICON_ALIASES,
    },
  },
  args: {
    icon: 'search',
    className: 'text-card-foreground',
  },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Gallery: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
      {ICON_ALIASES.map((alias) => (
        <div
          key={alias}
          className="flex flex-col items-center gap-2 rounded-md border border-border bg-card p-3 text-card-foreground"
        >
          <Icon icon={alias} className="size-5" />
          <code className="max-w-full truncate font-mono text-xs text-muted-foreground">
            {alias}
          </code>
        </div>
      ))}
    </div>
  ),
};
