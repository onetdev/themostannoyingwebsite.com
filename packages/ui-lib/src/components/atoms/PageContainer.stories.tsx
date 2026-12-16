import type { Meta, StoryObj } from '@storybook/react';

import {
  PAGE_CONTAINER_WIDTHS,
  PageContainer,
  type PageContainerWidth,
} from './PageContainer';

const WIDTHS = Object.keys(PAGE_CONTAINER_WIDTHS) as PageContainerWidth[];

const meta = {
  title: 'Atoms/PageContainer',
  component: PageContainer,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Centers content within the shared horizontal gutter and applies a semantic max width from `PAGE_CONTAINER_WIDTHS` (`narrow`, `reading`, `standard`, `document`, `wide`, `fluid`). With `padded` enabled (the default) it adds the shared vertical page rhythm (`py-6 md:py-8`); disable it when the parent layout owns vertical positioning.',
      },
    },
  },
  argTypes: {
    width: {
      control: 'select',
      options: WIDTHS,
    },
    padded: {
      control: 'boolean',
    },
  },
  args: {
    width: 'standard',
    padded: true,
  },
} satisfies Meta<typeof PageContainer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <PageContainer {...args} className="rounded-lg border border-dashed p-4">
      <div className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
        Page content constrained by the selected semantic width.
      </div>
    </PageContainer>
  ),
};

export const AllWidths: Story = {
  render: (args) => (
    <div className="space-y-2">
      {WIDTHS.map((width) => (
        <div key={width} className="rounded-lg border border-dashed">
          <PageContainer
            {...args}
            width={width}
            className="rounded-lg bg-muted/50 px-4"
          >
            <div className="flex items-center justify-between gap-4 text-sm">
              <code className="font-mono">{width}</code>
              <span className="text-muted-foreground">
                {PAGE_CONTAINER_WIDTHS[width]}
              </span>
            </div>
          </PageContainer>
        </div>
      ))}
    </div>
  ),
};

export const WithoutVerticalPadding: Story = {
  args: {
    padded: false,
    width: 'narrow',
  },
  render: (args) => (
    <PageContainer {...args} className="rounded-lg border border-dashed p-4">
      <div className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
        The parent layout owns vertical positioning.
      </div>
    </PageContainer>
  ),
};
