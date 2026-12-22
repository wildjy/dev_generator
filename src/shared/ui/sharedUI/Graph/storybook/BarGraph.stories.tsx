import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts } from '@/shared/ui/storybook/story';
import { BarGraph } from '../BarGraph';

/** 가로 막대 — 막대(value)와 내 위치 표시(score) */
const meta = {
  title: 'sharedUI/Graph/BarGraph',
  component: BarGraph,
  args: { min: 0, max: 100, value: 62, score: 78, size: 20, direction: 'default' },
  argTypes: { type: opts('base', 'type_1', 'type_2'), direction: opts('default', 'right') },
} satisfies Meta<typeof BarGraph>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Labels: Story = {
  name: '이름 · 색 바꾸기',
  args: { value: { score: 45, label: '평균 가격' }, score: { score: 70, label: '이 상품', color: '#0069e2' }, color: ['#bbe1ff', '#eeeeee'] },
};
export const Right: Story = { name: '오른쪽부터', args: { direction: 'right', value: 40 } };
export const Type1: Story = { name: '노랑 (type_1)', args: { type: 'type_1' } };
export const Type2: Story = { name: '초록 (type_2)', args: { type: 'type_2' } };
/** 값을 가린 상태 */
export const Disabled: Story = { name: '값 가림', args: { disabled: true } };

export default meta;
