import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box, framed } from '@/shared/ui/storybook/story';
import { Notice } from '../../sharedUI/Info/Notice';
import { PrimaryButton } from '../buttons';
import { StickyActions } from '../layout';

/** 화면 아래 고정 실행 줄 — 버튼은 scale="lg" 로 */
const meta = {
  title: 'kit/레이아웃/StickyActions',
  component: StickyActions,
  args: { children: <PrimaryButton scale="lg">출력</PrimaryButton> },
  argTypes: { children: { control: false }, notice: { control: false } },
  parameters: framed(320),
  decorators: [
    (Story) => (
      <div>
        <Box style={{ height: '200vh' }}>스크롤해도 버튼이 아래에 남습니다.</Box>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StickyActions>;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: '기본' };
export const WithNotice: Story = { name: '위에 안내', args: { notice: <Notice tone="error">URL 을 입력하세요.</Notice> } };

export default meta;
