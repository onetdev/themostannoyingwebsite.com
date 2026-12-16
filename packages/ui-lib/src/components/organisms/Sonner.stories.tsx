import type { Meta, StoryObj } from '@storybook/react';
import type { ComponentProps } from 'react';

import { Button } from '../atoms';
import { Toaster, toast } from './Sonner';

type ToasterProps = ComponentProps<typeof Toaster>;

const meta = {
  title: 'Organisms/Sonner',
  component: Toaster,
  tags: ['autodocs'],
  args: {
    id: 'sonner-light',
    theme: 'light',
  },
  argTypes: {
    theme: {
      control: 'select',
      options: ['light', 'dark', 'system'],
    },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Toaster and `toast` helpers from [Sonner](https://sonner.emilkowal.ski/), with icons and CSS variables mapped to ui-lib design tokens. The `theme` prop (`light` | `dark` | `system`) drives toast appearance: ui-lib stays prop-driven, while the app bridges its resolved runtime theme via `ThemedToaster`. Triggers below call `toast.success`, `info`, `warning`, `error`, `loading`, and a custom card via `toast.custom`.',
      },
    },
  },
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

function showCustomToast(toasterId: string) {
  toast.custom(
    (id) => (
      <div className="toast-card w-80 justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-medium">Custom toast</p>
          <p className="text-muted-foreground text-xs">
            Rendered with toast.custom and the shared `toast-card` utility.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => toast.dismiss(id)}>
          Dismiss
        </Button>
      </div>
    ),
    { toasterId },
  );
}

function ToastPlayground({ id, theme }: ToasterProps) {
  const toasterId = id ?? 'sonner-playground';
  const options = { toasterId };

  return (
    <div className="flex flex-col gap-4">
      <Toaster id={toasterId} theme={theme} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => toast.success('Saved successfully', options)}>
          Success
        </Button>
        <Button onClick={() => toast.info('Here is some information', options)}>
          Info
        </Button>
        <Button onClick={() => toast.warning('Watch out', options)}>
          Warning
        </Button>
        <Button onClick={() => toast.error('Something went wrong', options)}>
          Error
        </Button>
        <Button
          onClick={() =>
            toast.loading('Loading data...', { ...options, duration: 2000 })
          }
        >
          Loading
        </Button>
        <Button onClick={() => showCustomToast(toasterId)}>Custom card</Button>
      </div>
    </div>
  );
}

export const LightTheme: Story = {
  render: (args) => <ToastPlayground {...args} />,
};

export const DarkTheme: Story = {
  args: {
    id: 'sonner-dark',
    theme: 'dark',
  },
  render: (args) => <ToastPlayground {...args} />,
};
