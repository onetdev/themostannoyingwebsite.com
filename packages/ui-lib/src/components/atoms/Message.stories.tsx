import type { Meta, StoryObj } from '@storybook/react';

import { Avatar, AvatarFallback } from './Avatar';
import { Bubble, BubbleContent } from './Bubble';
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader,
} from './Message';

const conversation = [
  {
    id: 'greeting',
    align: 'start',
    author: 'Bao Nguyen',
    initials: 'BN',
    text: 'Hello! How can I help you today?',
    footer: '2 minutes ago',
  },
  {
    id: 'refund',
    align: 'end',
    author: 'Jamie Doe',
    initials: 'JD',
    text: 'I would like a refund, please.',
    footer: '1 minute ago',
  },
  {
    id: 'reply',
    align: 'start',
    author: 'Bao Nguyen',
    initials: 'BN',
    text: 'Sure, I can help with that.',
    footer: 'just now',
  },
] as const;

const meta = {
  title: 'Atoms/Message',
  component: Message,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Chat message layout primitives. Compose `MessageGroup` with `Message` rows aligned `start` or `end`, add `MessageAvatar`, and place content in `MessageContent` with optional `MessageHeader` and `MessageFooter`. End-aligned rows reverse direction, and messages with a footer shift the avatar upward.',
      },
    },
  },
  argTypes: {
    align: {
      control: 'select',
      options: ['start', 'end'],
    },
  },
  args: {
    align: 'start',
  },
} satisfies Meta<typeof Message>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Message {...args} className="w-96">
      <MessageAvatar>
        <Avatar size="sm">
          <AvatarFallback>BN</AvatarFallback>
        </Avatar>
      </MessageAvatar>
      <MessageContent>
        <MessageHeader>Bao Nguyen</MessageHeader>
        <Bubble
          variant={args.align === 'end' ? 'default' : 'muted'}
          align={args.align}
        >
          <BubbleContent>Hello! How can I help you today?</BubbleContent>
        </Bubble>
        <MessageFooter>2 minutes ago</MessageFooter>
      </MessageContent>
    </Message>
  ),
};

export const EndAligned: Story = {
  args: {
    align: 'end',
  },
  render: (args) => (
    <Message {...args} className="w-96">
      <MessageAvatar>
        <Avatar size="sm">
          <AvatarFallback>JD</AvatarFallback>
        </Avatar>
      </MessageAvatar>
      <MessageContent>
        <MessageHeader>Jamie Doe</MessageHeader>
        <Bubble
          variant={args.align === 'end' ? 'default' : 'muted'}
          align={args.align}
        >
          <BubbleContent>I would like a refund, please.</BubbleContent>
        </Bubble>
        <MessageFooter>Delivered</MessageFooter>
      </MessageContent>
    </Message>
  ),
};

export const GroupedConversation: Story = {
  render: () => (
    <MessageGroup className="w-96">
      {conversation.map((item) => (
        <Message key={item.id} align={item.align}>
          <MessageAvatar>
            <Avatar size="sm">
              <AvatarFallback>{item.initials}</AvatarFallback>
            </Avatar>
          </MessageAvatar>
          <MessageContent>
            <MessageHeader>{item.author}</MessageHeader>
            <Bubble
              variant={item.align === 'end' ? 'default' : 'muted'}
              align={item.align}
            >
              <BubbleContent>{item.text}</BubbleContent>
            </Bubble>
            <MessageFooter>{item.footer}</MessageFooter>
          </MessageContent>
        </Message>
      ))}
    </MessageGroup>
  ),
};
