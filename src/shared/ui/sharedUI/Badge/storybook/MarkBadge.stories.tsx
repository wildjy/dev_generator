import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Row } from '@/shared/ui/storybook/story';
import { MarkBadge } from '../MarkBadge';

/** 작은 표시 배지 — 드롭다운 항목 앞의 필요 · 권장 · 쌓임 표시 */
const meta = {
  title: 'sharedUI/Badge/MarkBadge',
  component: MarkBadge,
  args: { tone: 'required', children: '⚠ 필요' },
  argTypes: { tone: opts('required', 'recommend', 'ok', 'stacked', 'muted', 'info') },
} satisfies Meta<typeof MarkBadge>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const All: Story = {
  name: '모든 색',
  render: () => (
    <Row>
      <MarkBadge tone="required">⚠ 필요</MarkBadge>
      <MarkBadge tone="recommend">⚠ 권장</MarkBadge>
      <MarkBadge tone="ok">추천</MarkBadge>
      <MarkBadge tone="stacked">✓ 쌓임</MarkBadge>
      <MarkBadge tone="muted">deprecated</MarkBadge>
      <MarkBadge tone="info">기본</MarkBadge>
    </Row>
  ),
};

export default meta;
