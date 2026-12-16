import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';

import { Slider } from './Slider';

const meta = {
  title: 'Atoms/Slider',
  component: Slider,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Base UI Slider wrapper with theme tokens for the track, range and thumb. Provide a one-item array for a single thumb or multiple values for a range; `orientation="vertical"` supports vertical layouts. Supports controlled `value`/`onValueChange` and uncontrolled `defaultValue`.',
      },
    },
  },
  argTypes: {
    orientation: {
      control: 'select',
      options: ['horizontal', 'vertical'],
    },
    disabled: {
      control: 'boolean',
    },
  },
  args: {
    min: 0,
    max: 100,
    orientation: 'horizontal',
  },
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-80">
      <Slider {...args} defaultValue={[40]} aria-label="Value" />
    </div>
  ),
};

export const Range: Story = {
  render: (args) => (
    <div className="w-80">
      <Slider {...args} defaultValue={[25, 75]} aria-label="Price range" />
    </div>
  ),
};

export const Vertical: Story = {
  args: {
    orientation: 'vertical',
  },
  render: (args) => (
    <div className="flex h-48 items-center gap-4">
      <Slider {...args} defaultValue={[60]} aria-label="Vertical value" />
    </div>
  ),
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
  render: (args) => (
    <div className="w-80">
      <Slider {...args} defaultValue={[35]} aria-label="Disabled value" />
    </div>
  ),
};

function ControlledSlider(args: Meta<typeof Slider>['args']) {
  const [value, setValue] = useState<number[]>([70]);

  return (
    <div className="w-80">
      <Slider
        {...args}
        value={value}
        onValueChange={(next) =>
          setValue(Array.isArray(next) ? [...next] : [next])
        }
        aria-label="Controlled value"
      />
    </div>
  );
}

export const Controlled: Story = {
  render: (args) => <ControlledSlider {...args} />,
};
