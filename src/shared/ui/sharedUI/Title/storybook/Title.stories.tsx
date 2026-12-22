import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { Title } from '../Title';

/** 제목 — sub 는 1024px 이상에서만 보인다 */
const meta = {
  title: 'sharedUI/Title/Title',
  component: Title,
  args: { tag: 'h2', title: '주문 내역', sub: '최근 30일', align: 'left' },
  argTypes: { align: opts('left', 'center', 'right'), type: opts('default', 'report'), tag: opts('p', 'h1', 'h2', 'h3'), children: { control: false } },
} satisfies Meta<typeof Title>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Center: Story = { name: '가운데', args: { align: 'center' } };
export const Large: Story = { name: '크게', args: { addClass: 'text-3xl' } };
/** child 면 title 대신 children 을 그대로 그린다 */
export const Child: Story = { name: '직접 꾸미기 (child)', args: { child: true, children: <>주문 <b>128</b>건</> } };

export default meta;
