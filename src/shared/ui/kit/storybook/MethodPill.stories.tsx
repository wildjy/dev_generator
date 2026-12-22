import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Row } from '@/shared/ui/storybook/story';
import { MethodPill } from '../badges';

/** HTTP 메서드 배지 — 색은 tone.ts 의 METHOD_TONE */
const meta = {
  title: 'kit/배지/MethodPill',
  component: MethodPill,
  args: { method: 'GET' },
  argTypes: { method: opts('GET', 'POST', 'PUT', 'PATCH', 'DELETE') },
} satisfies Meta<typeof MethodPill>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };

/** 규칙에 없는 메서드(HEAD)는 회색 */
export const All: Story = {
  name: '모든 메서드',
  render: () => (
    <Row>
      {['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'].map((m) => (
        <MethodPill key={m} method={m} />
      ))}
    </Row>
  ),
};

export default meta;
