import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Row } from '@/shared/ui/storybook/story';
import { InBadge } from '../badges';

/** 파라미터 위치 배지 — path 보라 · query 청록 · body 주황 */
const meta = {
  title: 'kit/배지/InBadge',
  component: InBadge,
  args: { where: 'path' },
  argTypes: { where: opts('path', 'query', 'body') },
} satisfies Meta<typeof InBadge>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const All: Story = {
  name: '모든 위치',
  render: () => (
    <Row>
      <InBadge where="path" />
      <InBadge where="query" />
      <InBadge where="body" />
    </Row>
  ),
};

export default meta;
