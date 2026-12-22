import type { Meta, StoryObj } from '@storybook/react-vite';
import { DonutGraphCanvas } from '../DonutGraphCanvas';

/** 도넛 그래프 (canvas) — 반원 · 눈금 · 여러 항목 비율 */
const meta = {
  title: 'sharedUI/Graph/DonutGraphCanvas',
  component: DonutGraphCanvas,
  args: { min: 0, max: 100, unit: '점', size: { size: 180, depth: 20 }, scores: { show: true, score: 72 } },
} satisfies Meta<typeof DonutGraphCanvas>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Half: Story = { name: '반원', args: { half: true } };
export const Tick: Story = { name: '눈금', args: { tick: { show: true, length: 4, label: true } } };
/** score 를 배열로 주면 항목별 비율. total 이면 합계를 100% 로 본다 */
export const Multiple: Story = {
  name: '여러 항목',
  args: {
    unit: '%',
    size: { size: 220, depth: 50 },
    colors: ['#0069e2', '#14b8a6', '#f59e0b'],
    scores: { show: true, score: [50, 30, 20], total: true, label: ['배송 완료', '배송 중', '취소'], center: true },
  },
};
export const Disabled: Story = { name: '값 가림', args: { disabled: true } };

export default meta;
