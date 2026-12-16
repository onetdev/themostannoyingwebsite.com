import type { Meta, StoryObj } from '@storybook/react';
import { AnimatePresence } from 'motion/react';
import { useState } from 'react';

import { Button } from './Button';
import { FadeIn } from './FadeIn';

function FadeInPresenceDemo() {
  const [visible, setVisible] = useState(true);

  return (
    <div className="flex w-80 flex-col items-start gap-3">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? 'Hide panel' : 'Show panel'}
      </Button>
      <AnimatePresence initial={false}>
        {visible && (
          <FadeIn
            key="panel"
            y={12}
            className="bg-card w-full rounded-lg border p-4 text-sm shadow-sm"
          >
            Enter and exit styles are applied through AnimatePresence.
          </FadeIn>
        )}
      </AnimatePresence>
    </div>
  );
}

const meta = {
  title: 'Atoms/FadeIn',
  component: FadeIn,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Fades content in on mount using `motion/react` (`motion.div`), with an optional vertical offset via `y` and a configurable `duration`. An `exit` transition is provided for use inside `AnimatePresence`. There is no built-in prefers-reduced-motion guard; respect reduced-motion preferences at the app level.',
      },
    },
  },
  args: {
    duration: 0.5,
    y: 0,
  },
} satisfies Meta<typeof FadeIn>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-80">
      <FadeIn
        {...args}
        className="bg-card rounded-lg border p-4 text-sm shadow-sm"
      >
        Fades in on mount.
      </FadeIn>
    </div>
  ),
};

export const SlideUp: Story = {
  args: {
    duration: 0.6,
    y: 16,
  },
  render: (args) => (
    <div className="w-80">
      <FadeIn
        {...args}
        className="bg-card rounded-lg border p-4 text-sm shadow-sm"
      >
        Fades in while sliding upward.
      </FadeIn>
    </div>
  ),
};

export const WithAnimatePresence: Story = {
  render: () => <FadeInPresenceDemo />,
};
