import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Icon } from '../../../kit/icons';
import { opts, Row } from '@/shared/ui/storybook/story';
import { WrButton } from '../WrButton';

const VARIANTS = ['primary', 'secondary', 'utility', 'confirm', 'warning', 'delete', 'text'] as const;

/** 용도별 색이 정해진 버튼 (확인 · 경고 · 삭제 등) */
const meta = {
  title: 'sharedUI/Button/WrButton',
  component: WrButton,
  args: { children: '저장', variant: 'primary', size: 'md', onClick: fn() },
  argTypes: { variant: opts(...VARIANTS), size: opts('lg', 'md', 'sm', 'text'), startIcon: { control: false }, endIcon: { control: false } },
} satisfies Meta<typeof WrButton>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Variants: Story = {
  name: '모양 (variant)',
  render: (args) => (
    <Row>
      {VARIANTS.map((variant) => (
        <WrButton key={variant} {...args} variant={variant}>{variant}</WrButton>
      ))}
    </Row>
  ),
};
export const DisabledVariants: Story = {
  name: '사용 안 함',
  render: (args) => (
    <Row>
      {VARIANTS.map((variant) => (
        <WrButton key={variant} {...args} variant={variant} disabled>{variant}</WrButton>
      ))}
    </Row>
  ),
};
export const Sizes: Story = {
  name: '크기 (size)',
  render: (args) => (
    <Row>
      {(['lg', 'md', 'sm', 'text'] as const).map((size) => (
        <WrButton key={size} {...args} size={size}>{size}</WrButton>
      ))}
    </Row>
  ),
};
export const WithIcon: Story = { name: '아이콘과 함께', args: { endIcon: <Icon name="arrow" size="sm" />, children: '다음' } };

export default meta;
