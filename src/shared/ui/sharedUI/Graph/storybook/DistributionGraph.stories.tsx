import type { Meta, StoryObj } from '@storybook/react-vite';
import { DistributionGraph } from '../DistributionGraph';

/** 등급별 분포 — 값이 클수록 진하게 그린다 */
const meta = {
  title: 'sharedUI/Graph/DistributionGraph',
  component: DistributionGraph,
  args: { value: [4, 7, 12, 17, 20, 17, 12, 7, 4].map((value) => ({ value })), color: 210, center: false },
  argTypes: { color: { control: { type: 'range', min: 0, max: 360 }, description: '색상(hue) — 0 빨강 · 120 초록 · 240 파랑' } },
} satisfies Meta<typeof DistributionGraph>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Center: Story = { name: '가운데 맞춤', args: { center: true } };
export const Hue: Story = { name: '다른 색', args: { color: 140 } };

export default meta;
