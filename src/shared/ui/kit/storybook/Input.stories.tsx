import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Input } from '../inputs';

/** 한 줄 입력 (sharedUI TextInput 을 폼 밀도에 맞춘 것) */
const meta = {
  title: 'kit/입력/Input',
  component: Input,
  args: { addId: 'input-default', label: '상품 이름', onChange: fn() },
} satisfies Meta<typeof Input>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Mono: Story = { name: '코드 · 이름 칸 (mono)', args: { addId: 'input-mono', mono: true, defaultValue: 'productName' } };
export const Disabled: Story = { name: '사용 안 함', args: { addId: 'input-disabled', disabled: true, defaultValue: '키보드' } };

export default meta;
