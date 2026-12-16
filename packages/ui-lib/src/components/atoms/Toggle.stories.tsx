import type { Meta, StoryObj } from '@storybook/react';

import { Icon } from './Icon';
import { Toggle } from './Toggle';

const meta = {
  title: 'Atoms/Toggle',
  component: Toggle,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Base UI Toggle button with `default` and `outline` variants and three sizes. Uncontrolled toggles use `defaultPressed`; controlled ones use `pressed` plus `onPressedChange`. Include an accessible name (`aria-label` or visible text).',
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'outline'],
    },
    size: {
      control: 'select',
      options: ['default', 'sm', 'lg'],
    },
    disabled: {
      control: 'boolean',
    },
  },
  args: {
    variant: 'default',
    size: 'default',
  },
} satisfies Meta<typeof Toggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Toggle {...args} aria-label="Bold">
      <Icon icon="check" />
    </Toggle>
  ),
};

export const WithLabel: Story = {
  render: (args) => <Toggle {...args}>Toggle me</Toggle>,
};

export const Pressed: Story = {
  args: {
    defaultPressed: true,
  },
  render: (args) => <Toggle {...args}>Pressed</Toggle>,
};

export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Toggle {...args} variant="default">
        Default
      </Toggle>
      <Toggle {...args} variant="outline">
        Outline
      </Toggle>
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Toggle {...args} size="sm">
        Small
      </Toggle>
      <Toggle {...args} size="default">
        Default
      </Toggle>
      <Toggle {...args} size="lg">
        Large
      </Toggle>
    </div>
  ),
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
  render: (args) => <Toggle {...args}>Disabled</Toggle>,
};
