import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Row } from '@/shared/ui/storybook/story';
import { StatusBadge } from '../StatusBadge';

/** 짧은 상태를 알리는 배지 */
const meta = {
  title: 'sharedUI/Badge/StatusBadge',
  component: StatusBadge,
  args: { children: '판매중', tone: 'blue', size: 'md', bold: false },
  argTypes: { tone: opts('blue', 'gray', 'teal', 'amber', 'red'), size: opts('sm', 'md', 'lg'), bold: { control: 'boolean' } },
} satisfies Meta<typeof StatusBadge>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Tones: Story = {
  name: '색 (tone)',
  render: (args) => (
    <Row>
      <StatusBadge {...args} tone="blue">판매중</StatusBadge>
      <StatusBadge {...args} tone="gray">종료</StatusBadge>
      <StatusBadge {...args} tone="teal">유지</StatusBadge>
      <StatusBadge {...args} tone="amber">재고 적음</StatusBadge>
      <StatusBadge {...args} tone="red">실패</StatusBadge>
    </Row>
  ),
};
export const Sizes: Story = {
  name: '크기 (size)',
  render: (args) => (
    <Row>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <StatusBadge key={size} {...args} size={size}>{size}</StatusBadge>
      ))}
    </Row>
  ),
};

export default meta;
