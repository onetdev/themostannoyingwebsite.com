import type { Meta, StoryObj } from '@storybook/react';

import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from './Avatar';
import { Icon } from './Icon';

const AVATAR_SRC =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#dbeafe"/><circle cx="32" cy="24" r="12" fill="#60a5fa"/><path d="M8 64c0-14 10-24 24-24s24 10 24 24" fill="#1d4ed8"/></svg>',
  );

const AVATAR_SIZES = ['sm', 'default', 'lg'] as const;

const meta = {
  title: 'Atoms/Avatar',
  component: Avatar,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Circular avatar primitive built on Base UI Avatar. Compose `Avatar` with `AvatarImage` and `AvatarFallback`, add an optional `AvatarBadge`, and stack multiple avatars with `AvatarGroup` plus `AvatarGroupCount`. Supports `sm`, `default`, and `lg` sizes; the fallback shows while the image loads, if it fails, or when no image is provided.',
      },
    },
  },
  argTypes: {
    size: {
      control: 'select',
      options: ['sm', 'default', 'lg'],
    },
  },
  args: {
    size: 'default',
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Avatar {...args} aria-label="Bao Nguyen">
      <AvatarImage src={AVATAR_SRC} alt="Bao Nguyen" />
      <AvatarFallback>BN</AvatarFallback>
    </Avatar>
  ),
};

export const Fallback: Story = {
  render: (args) => (
    <Avatar {...args} aria-label="Jamie Doe">
      <AvatarImage src="data:image/png;base64,invalid" alt="" />
      <AvatarFallback>JD</AvatarFallback>
    </Avatar>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-4">
      {AVATAR_SIZES.map((size) => (
        <div key={size} className="flex flex-col items-center gap-1">
          <Avatar {...args} size={size} aria-label={`Avatar ${size}`}>
            <AvatarImage src={AVATAR_SRC} alt="" />
            <AvatarFallback>
              {size === 'sm' ? 'S' : size === 'lg' ? 'L' : 'M'}
            </AvatarFallback>
          </Avatar>
          <span className="text-muted-foreground text-xs">{size}</span>
        </div>
      ))}
    </div>
  ),
};

export const WithBadge: Story = {
  render: (args) => (
    <div className="flex items-center gap-4">
      {AVATAR_SIZES.map((size) => (
        <Avatar
          key={size}
          {...args}
          size={size}
          aria-label={`Avatar with status ${size}`}
        >
          <AvatarImage src={AVATAR_SRC} alt="" />
          <AvatarFallback>ON</AvatarFallback>
          <AvatarBadge>
            <Icon icon="check" />
          </AvatarBadge>
        </Avatar>
      ))}
    </div>
  ),
};

export const Group: Story = {
  render: (args) => (
    <AvatarGroup>
      <Avatar {...args}>
        <AvatarImage src={AVATAR_SRC} alt="" />
        <AvatarFallback>AL</AvatarFallback>
      </Avatar>
      <Avatar {...args}>
        <AvatarImage src={AVATAR_SRC} alt="" />
        <AvatarFallback>GH</AvatarFallback>
      </Avatar>
      <Avatar {...args}>
        <AvatarImage src={AVATAR_SRC} alt="" />
        <AvatarFallback>AT</AvatarFallback>
      </Avatar>
      <AvatarGroupCount>+3</AvatarGroupCount>
    </AvatarGroup>
  ),
};
