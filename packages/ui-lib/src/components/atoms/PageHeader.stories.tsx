import type { Meta, StoryObj } from '@storybook/react';

import { Button } from './Button';
import { PageHeader } from './PageHeader';

const meta = {
  title: 'Atoms/PageHeader',
  component: PageHeader,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Shared page-title block built on `PageHeadline`. Keeps the headline, optional description, and optional actions on the same vertical rhythm across standard content pages. Use `align="center"` for centered empty/error states; children render after the description block.',
      },
    },
  },
  argTypes: {
    align: {
      control: 'select',
      options: ['start', 'center'],
    },
  },
  args: {
    title: 'Page title',
    description:
      'Optional supporting copy explaining the page purpose, constrained to a readable measure.',
    align: 'start',
  },
} satisfies Meta<typeof PageHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithActions: Story = {
  render: (args) => (
    <PageHeader
      {...args}
      actions={
        <Button variant="outline" size="sm">
          Share
        </Button>
      }
    />
  ),
};

export const Centered: Story = {
  args: {
    align: 'center',
    title: 'Nothing here yet',
    description: 'Centered title blocks pair well with empty and error states.',
  },
};

export const WithChildren: Story = {
  args: {
    title: 'Settings',
    description: 'Manage your account and preferences.',
  },
  render: (args) => (
    <PageHeader {...args}>
      <div className="mt-4 rounded-lg border border-border bg-muted/40 p-4 text-sm">
        Additional header-adjacent content.
      </div>
    </PageHeader>
  ),
};
