import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Icon } from '../../../kit/icons';
import { opts, Row } from '@/shared/ui/storybook/story';
import { ShadButton } from '../ShadButton';

const VARIANTS = ['primary', 'destructive', 'outline', 'secondary', 'ghost', 'link'] as const;
const SIZES = ['xlarge', 'large', 'medium', 'small', 'xsmall'] as const;

/** shadcn 방식 버튼 — variant · size · icon */
const meta = {
  title: 'sharedUI/Button/ShadButton',
  component: ShadButton,
  args: { children: '확인', variant: 'primary', size: 'large', onClick: fn() },
  argTypes: { variant: opts(...VARIANTS), size: opts(...SIZES), iconPosition: opts('left', 'right'), icon: { control: false } },
} satisfies Meta<typeof ShadButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Variants: Story = {
  name: '모양 (variant)',
  render: (args) => (
    <Row>
      {VARIANTS.map((variant) => (
        <ShadButton key={variant} {...args} variant={variant}>{variant}</ShadButton>
      ))}
    </Row>
  ),
};
export const Sizes: Story = {
  name: '크기 (size)',
  render: (args) => (
    <Row>
      {SIZES.map((size) => (
        <ShadButton key={size} {...args} size={size}>{size}</ShadButton>
      ))}
    </Row>
  ),
};
export const WithIcon: Story = { name: '아이콘과 함께', args: { icon: <Icon name="arrow" />, iconPosition: 'right', children: '다음' } };
export const Disabled: Story = { name: '사용 안 함', args: { disabled: true } };

export default meta;
