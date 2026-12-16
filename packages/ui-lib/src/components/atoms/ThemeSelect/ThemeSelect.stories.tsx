import type { Meta, StoryObj } from '@storybook/react';
import { useEffect, useState } from 'react';

import {
  ThemeSelect,
  type ThemeSelectProps,
  type ThemeSelectValue,
} from './ThemeSelect';

const meta = {
  title: 'Atoms/ThemeSelect',
  component: ThemeSelect,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Three-state theme preference selector (`system` | `light` | `dark`) built on the shared Select primitives. The component is fully prop-driven and never imports a theme library; the app supplies localized `text` and bridges its theme context through a small adapter. The trigger keeps a static theme glyph while options carry state icons, and the accessible name includes the active preference.',
      },
    },
  },
  argTypes: {
    value: {
      control: 'select',
      options: ['system', 'light', 'dark'],
    },
    displayOnlyIcon: {
      control: 'boolean',
    },
  },
  args: {
    text: {
      label: 'Theme',
      system: 'System (auto)',
      light: 'Light',
      dark: 'Dark',
    },
    value: 'system',
    onValueChange: () => undefined,
  },
} satisfies Meta<typeof ThemeSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

function ThemeSelectDemo(args: ThemeSelectProps) {
  const [value, setValue] = useState<ThemeSelectValue>(args.value);

  useEffect(() => {
    setValue(args.value);
  }, [args.value]);

  return <ThemeSelect {...args} value={value} onValueChange={setValue} />;
}

export const Default: Story = {
  render: (args) => <ThemeSelectDemo {...args} />,
};

export const Light: Story = {
  args: {
    value: 'light',
  },
  render: (args) => <ThemeSelectDemo {...args} />,
};

export const Dark: Story = {
  args: {
    value: 'dark',
  },
  render: (args) => <ThemeSelectDemo {...args} />,
};

export const IconOnly: Story = {
  args: {
    value: 'dark',
    displayOnlyIcon: true,
  },
  render: (args) => <ThemeSelectDemo {...args} />,
};
