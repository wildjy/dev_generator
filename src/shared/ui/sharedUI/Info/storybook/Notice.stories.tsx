import type { Meta, StoryObj } from '@storybook/react-vite';
import { opts, Stack } from '@/shared/ui/storybook/story';
import { Notice } from '../Notice';

/** 알림 상자 — items 를 주면 목록, 아니면 children 을 그대로 */
const meta = {
  title: 'sharedUI/Info/Notice',
  component: Notice,
  args: { tone: 'info', children: '값이 없는 선택 쿼리는 요청에서 뺍니다.' },
  argTypes: { tone: opts('info', 'warn', 'error'), children: { control: 'text' } },
} satisfies Meta<typeof Notice>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const Tones: Story = {
  name: '모든 색',
  render: () => (
    <Stack>
      <Notice tone="info">안내합니다.</Notice>
      <Notice tone="warn">확인이 필요합니다.</Notice>
      <Notice tone="error">주소를 읽지 못했습니다.</Notice>
    </Stack>
  ),
};
export const Items: Story = { name: '목록', args: { tone: 'warn', children: undefined, items: ['응답 예시가 비어 있습니다.', '함수 이름을 확인하세요.'] } };

export default meta;
