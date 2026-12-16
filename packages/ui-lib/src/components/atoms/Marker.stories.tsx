import type { Meta, StoryObj } from '@storybook/react';

import { Icon } from './Icon';
import { Marker, MarkerContent, MarkerIcon } from './Marker';

const meta = {
  title: 'Atoms/Marker',
  component: Marker,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Horizontal marker row for dividers and labels, built on Base UI `useRender`. Variants: `default`, `separator` (content centered between lines), and `border` (bottom border with padding). Compose with `MarkerIcon` (decorative, hidden from assistive tech) and `MarkerContent`.',
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'separator', 'border'],
    },
  },
  args: {
    variant: 'default',
  },
} satisfies Meta<typeof Marker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-80">
      <Marker {...args}>
        <MarkerIcon>
          <Icon icon="info" />
        </MarkerIcon>
        <MarkerContent>Default marker with an icon</MarkerContent>
      </Marker>
    </div>
  ),
};

export const Separator: Story = {
  args: {
    variant: 'separator',
  },
  render: (args) => (
    <div className="w-80">
      <Marker {...args}>
        <MarkerContent>or</MarkerContent>
      </Marker>
    </div>
  ),
};

export const Border: Story = {
  args: {
    variant: 'border',
  },
  render: (args) => (
    <div className="w-80">
      <Marker {...args}>
        <MarkerIcon>
          <Icon icon="lock" />
        </MarkerIcon>
        <MarkerContent>Border marker with an icon</MarkerContent>
      </Marker>
    </div>
  ),
};
