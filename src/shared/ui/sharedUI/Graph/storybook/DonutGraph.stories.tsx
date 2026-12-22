import type { Meta, StoryObj } from '@storybook/react-vite';
import { DonutGraph } from '../DonutGraph';

/** 도넛 그래프 (CSS) — 가운데에 점수 / 만점 */
const meta = {
  title: 'sharedUI/Graph/DonutGraph',
  component: DonutGraph,
  args: { min: 0, max: 100, score: 72, size: { width: 120, depth: 20 } },
} satisfies Meta<typeof DonutGraph>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Color: Story = { name: '색 · 두께', args: { color: ['#0069e2', '#eeeeee'], size: { width: 160, depth: 30 } } };
export const Full: Story = { name: '가득', args: { score: 100 } };

export default meta;
