import type { Meta, StoryObj } from '@storybook/react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from './Tabs';

const meta = {
  title: 'Organisms/Tabs',
  component: Tabs,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'shadcn-styled Tabs built on Base UI with `default` and `line` list variants and horizontal or vertical orientation. `TabsTrigger` and `TabsContent` pair on matching `value` props, and the active content panel switches as tabs change.',
      },
    },
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Tabs defaultValue="account" className="w-full max-w-md">
      <TabsList>
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="password">Password</TabsTrigger>
      </TabsList>
      <TabsContent value="account">
        <div className="rounded-lg border p-4 text-sm">
          Make changes to your account here.
        </div>
      </TabsContent>
      <TabsContent value="password">
        <div className="rounded-lg border p-4 text-sm">
          Change your password here.
        </div>
      </TabsContent>
    </Tabs>
  ),
};

export const LineVariant: Story = {
  render: () => (
    <Tabs defaultValue="account" className="w-full max-w-md">
      <TabsList variant="line">
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="password">Password</TabsTrigger>
      </TabsList>
      <TabsContent value="account">
        <div className="rounded-lg border p-4 text-sm">
          Make changes to your account here.
        </div>
      </TabsContent>
      <TabsContent value="password">
        <div className="rounded-lg border p-4 text-sm">
          Change your password here.
        </div>
      </TabsContent>
    </Tabs>
  ),
};

export const Vertical: Story = {
  render: () => (
    <Tabs
      orientation="vertical"
      defaultValue="account"
      className="w-full max-w-md"
    >
      <TabsList>
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="password">Password</TabsTrigger>
      </TabsList>
      <TabsContent value="account">
        <div className="rounded-lg border p-4 text-sm">
          Make changes to your account here.
        </div>
      </TabsContent>
      <TabsContent value="password">
        <div className="rounded-lg border p-4 text-sm">
          Change your password here.
        </div>
      </TabsContent>
    </Tabs>
  ),
};
