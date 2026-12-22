import type { Meta, StoryObj } from '@storybook/react-vite';
import { MyScoreGraph } from '../MyScoreGraph';

/** 세로 위치 그래프 — 위에서 몇 % 인지 표시 */
const meta = {
  title: 'sharedUI/Graph/MyScoreGraph',
  component: MyScoreGraph,
  args: { min: 0, max: 100, score: 30, size: { width: 80, height: 160 } },
  decorators: [
    (Story) => (
      <div style={{ paddingLeft: 64 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MyScoreGraph>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Tick: Story = { name: '눈금', args: { tick: { show: true, length: 5 } } };
export const NoLabel: Story = { name: '이름 없이', args: { label: { show: false } } };

export default meta;
