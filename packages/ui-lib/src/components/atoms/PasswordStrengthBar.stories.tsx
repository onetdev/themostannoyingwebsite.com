import type { Meta, StoryObj } from '@storybook/react';

import { PasswordStrengthBar } from './PasswordStrengthBar';

const text = {
  label: 'Password Strength',
  weak: 'Weak',
  okay: 'Okay',
  veryStrong: 'Very Strong',
};

const meta = {
  title: 'Atoms/PasswordStrengthBar',
  component: PasswordStrengthBar,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Three-segment password strength indicator. Scores longer passwords and non-alphanumeric characters higher; each threshold reveals the matching translated label. Used by auth forms with localized `text` props.',
      },
    },
  },
  args: {
    text,
    password: 'shortpw',
  },
} satisfies Meta<typeof PasswordStrengthBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Weak: Story = {};

export const Okay: Story = {
  args: {
    password: 'longerpassword123',
  },
};

export const Strong: Story = {
  args: {
    password: 'Correct-Horse-Battery-Staple!42',
  },
};
